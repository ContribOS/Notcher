/* Notcher — renderer */
const api = window.island;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------------------------------------------------------------- icons (24x24 stroke)
const P = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  clip: '<rect x="7" y="3" width="10" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
  tray: '<path d="M22 13h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.5L2 13v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-7.5A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.5z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  play: '<path d="M7 4.5v15a.8.8 0 0 0 1.2.7l12-7.5a.8.8 0 0 0 0-1.4l-12-7.5A.8.8 0 0 0 7 4.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
  next: '<path d="M5 5.5v13a.7.7 0 0 0 1.1.6l9.5-6.5a.7.7 0 0 0 0-1.2L6.1 4.9A.7.7 0 0 0 5 5.5z" fill="currentColor" stroke="none"/><rect x="17" y="5" width="2.5" height="14" rx="1" fill="currentColor" stroke="none"/>',
  prev: '<path d="M19 5.5v13a.7.7 0 0 1-1.1.6l-9.5-6.5a.7.7 0 0 1 0-1.2l9.5-6.5a.7.7 0 0 1 1.1.6z" fill="currentColor" stroke="none"/><rect x="4.5" y="5" width="2.5" height="14" rx="1" fill="currentColor" stroke="none"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4M8 22h8"/>',
  micoff: '<path d="M2 2l20 20M15 9.3V5a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5.1 2.1M17 16.9A7 7 0 0 1 5 11v-1M19 10v1a7 7 0 0 1-.1 1.2M12 18v4M8 22h8"/>',
  vol: '<path d="M11 5L6 9H2v6h4l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  volx: '<path d="M11 5L6 9H2v6h4l5 4z" fill="currentColor"/><path d="M22 9l-6 6M16 9l6 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
  bt: '<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  focus: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  pin: '<path d="M12 17v5M9 10.8V4h6v6.8l2.5 3.2h-11z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  snooze: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3L2 6M22 6l-3-3"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4M10 2h4"/>',
  repeat: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  battery: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M8 4h8"/><circle cx="9" cy="14" r="1.2" fill="currentColor"/><circle cx="15" cy="14" r="1.2" fill="currentColor"/><path d="M2 13v3M22 13v3"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  broadcast: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>',
  cloud: '<path d="M17.5 19H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 12 3.5 3.5 0 0 1 17.5 19z"/>',
  cloudsun: '<path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M19.1 4.9l-1.4 1.4"/><path d="M15.9 12.6A4 4 0 1 0 8.2 10"/><path d="M17 21H9a4 4 0 1 1 .9-7.9A5 5 0 0 1 19.6 15 3 3 0 0 1 17 21z"/>',
  rain: '<path d="M17.5 15H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 8 3.5 3.5 0 0 1 17.5 15z"/><path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2"/>',
  snow: '<path d="M17.5 15H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 8 3.5 3.5 0 0 1 17.5 15z"/><path d="M8 19h.01M12 19h.01M16 19h.01M10 22h.01M14 22h.01"/>',
  storm: '<path d="M17.5 15H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 8 3.5 3.5 0 0 1 17.5 15z"/><path d="M13 15l-3 4h4l-3 4"/>',
  fog: '<path d="M4 10h16M3 14h18M5 18h14M7 6h10"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  up: '<path d="M18 15l-6-6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  desktop: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  photo: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>',
  camera: '<path d="M23 7l-7 5 7 5z"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1.2" fill="currentColor"/><circle cx="17.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="8.5" cy="7.5" r="1.2" fill="currentColor"/><circle cx="6.5" cy="12.5" r="1.2" fill="currentColor"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a6 6 0 0 0 6-6C22 6 17.5 2 12 2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  play2: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;
function paintIcons(root = document) { $$('i[data-i]', root).forEach((el) => { el.innerHTML = icon(el.dataset.i); }); }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDur = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const fmtBytes = (b) => { if (!b) return ''; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; } return `${b.toFixed(b < 10 && i ? 1 : 0)} ${u[i]}`; };
function ago(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
function until(t) {
  const s = Math.round((t - Date.now()) / 1000);
  if (s <= 0) return 'now';
  if (s < 3600) return `in ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return `in ${h}h${m ? ' ' + m + 'm' : ''}`; }
  return new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

// ---------------------------------------------------------------- state
const S = {
  settings: {}, clips: [], shelf: [], reminders: [],
  media: { active: false }, audio: {}, bright: null, stats: null, battery: null,
  tab: 'home', clipFilter: 'all', clipQuery: '',
  timer: { total: 300, remaining: 300, running: false, endsAt: 0 },
  weather: null, agents: [], deck: null, stream: null, chat: [], pinned: [],
  alerts: [], micUse: { apps: [] }, nextEvent: null, lyrics: null, lyricsView: false,
};
const islandEl = $('#island');

// ---------------------------------------------------------------- mode handling (collapsed / toast / expanded)
const ORDER = { collapsed: 0, toast: 1, expanded: 2 };
let mode = 'collapsed';
let modeSeq = 0;
async function setMode(m) {
  if (m === mode) return;
  const seq = ++modeSeq;
  const grow = ORDER[m] > ORDER[mode];
  mode = m;
  if (grow) {
    await api.setMode(m);            // window grows first…
    if (seq !== modeSeq) return;
    requestAnimationFrame(() => applyClass(m)); // …then the islandEl animates into it
  } else {
    applyClass(m);                   // islandEl animates down first…
    setTimeout(() => { if (seq === modeSeq) api.setMode(m); }, 360); // …then the window shrinks
  }
}
function applyClass(m) {
  islandEl.classList.remove('collapsed', 'toast', 'expanded');
  islandEl.classList.add(m);
  if (m === 'expanded') { onExpand(); }
}
const restingMode = () => (toastActive ? 'toast' : 'collapsed');

let hoverTimer = null, leaveTimer = null, dragDepth = 0, draggingOut = false, pointerDown = false;
function expand(tab) {
  clearTimeout(leaveTimer);
  if (tab) switchTab(tab);
  setMode('expanded');
}
function collapse() {
  clearTimeout(leaveTimer);
  if (typeof stopCam === 'function') { stopCam(); stopMic(); }
  if (pendingPrompt) { $('#banner').classList.add('hidden'); toastActive = true; }
  setMode(restingMode());   // sets `mode` synchronously, so the prompt below renders as a toast
  if (pendingPrompt) presentPrompt();
  if (!$('#phoneShare').classList.contains('hidden')) stopPhoneShare();
}
function keepOpen() {
  if (dragDepth > 0 || pointerDown) return true;
  const a = document.activeElement;
  return !!(a && ['INPUT', 'SELECT', 'TEXTAREA'].includes(a.tagName) && a.type !== 'range' && a.value && islandEl.matches(':hover'));
}
function scheduleCollapse(delay = 420) {
  clearTimeout(leaveTimer);
  leaveTimer = setTimeout(() => {
    if (mode !== 'expanded') return;
    if (islandEl.matches(':hover') || keepOpen()) return scheduleCollapse(600);
    collapse();
  }, delay);
}

islandEl.addEventListener('mouseenter', () => {
  clearTimeout(leaveTimer);
  if (mode === 'expanded') return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => expand(), S.settings.hoverDelay ?? 120);
});
islandEl.addEventListener('mouseleave', () => { clearTimeout(hoverTimer); if (mode === 'expanded') scheduleCollapse(); });
document.addEventListener('pointerdown', () => { pointerDown = true; });
document.addEventListener('pointerup', () => { pointerDown = false; });
window.addEventListener('blur', () => { pointerDown = false; if (mode === 'expanded' && !islandEl.matches(':hover')) scheduleCollapse(150); });
islandEl.addEventListener('click', () => { if (mode !== 'expanded') { clearTimeout(hoverTimer); expand(); } });

api.onCommand((c) => {
  if (c === 'toggle') { if (mode === 'expanded') collapse(); else { expand(); api.focus(); } }
  else if (c === 'open') { expand(); api.focus(); }
  else if (c === 'clipboard') { expand('clipboard'); api.focus(); setTimeout(() => $('#clipSearch').focus(), 350); }
  else if (typeof c === 'string' && c.startsWith('tab:')) { expand(c.slice(4)); api.focus(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') collapse(); });

// ---------------------------------------------------------------- tabs
function switchTab(t) {
  S.tab = t;
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  $$('.view').forEach((v) => v.classList.toggle('on', v.dataset.view === t));
  if (t === 'controls') api.refreshAudio();
  if (t === 'shelf') api.shelfGet().then(renderShelf);
  if (t === 'clipboard') renderClips();
  if (t === 'reminders') renderReminders();
  if (t === 'agents') loadAgents();
  if (t === 'deck') loadDeck();
  if (t === 'stream') loadStream();
  if (t === 'settings') loadGameStatus();
  if (t === 'calendar') loadCalendar();
  if (t === 'web') loadWeb();
  if (t === 'desktop') loadDesktop();
  if (t === 'launcher') loadLauncher();
  if (t === 'focus') { renderFocus(); renderFocusStats(); $('#focusDnd').checked = !!(S.settings.focus && S.settings.focus.dnd); $('#fsBreak').textContent = (S.settings.focus && S.settings.focus.breakMinutes) || 5; }
  if (t === 'calls') { renderCalls(); api.call('devices-get').then((d) => { if (d && (d.out.length || d.in.length)) { CALL.devices = d; fillDevices(); } }); }
  if (t !== 'calls' && typeof stopCam === 'function') { stopCam(); stopMic(); }
}
$$('#tabs button').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
function onExpand() { renderHome(); if (pendingPrompt) { toastActive = false; presentPrompt(); } }

// ---------------------------------------------------------------- toasts
let toastActive = false, toastTimer = null;
function showToast({ icon: ic = 'bell', art = null, title, sub = '', actions = [], duration = 3500, danger = false, glow = false }) {
  if (mode === 'expanded') { showBanner(title, sub, actions, duration); return; }
  const ti = $('#toastIcon');
  ti.className = 'toast-icon' + (danger ? ' danger' : '');
  ti.style.backgroundImage = art ? `url("${art}")` : '';
  ti.innerHTML = art ? '' : icon(ic);
  $('#toastTitle').textContent = title;
  $('#toastSub').textContent = sub;
  const box = $('#toastActions');
  box.innerHTML = '';
  actions.forEach((a) => {
    const b = document.createElement('button');
    b.textContent = a.label;
    if (a.primary) b.className = 'primary';
    b.addEventListener('click', (e) => { e.stopPropagation(); a.run(); hideToast(); });
    box.appendChild(b);
  });
  toastActive = true;
  if (glow) { islandEl.classList.remove('alerting'); void islandEl.offsetWidth; islandEl.classList.add('alerting'); }
  setMode('toast');
  clearTimeout(toastTimer);
  if (duration) toastTimer = setTimeout(hideToast, duration);
}
function hideToast() {
  clearTimeout(toastTimer);
  toastActive = false;
  islandEl.classList.remove('alerting');
  if (mode === 'toast') setMode('collapsed');
}
// A prompt that needs an answer (pairing, reminder, timer) survives open/close of the island:
// banner while open, toast while closed, until it's answered or times out.
let pendingPrompt = null;
function showPrompt(o) {
  const p = { ...o };
  p.actions = (o.actions || []).map((a) => ({ ...a, run: () => { if (pendingPrompt === p) pendingPrompt = null; a.run(); } }));
  pendingPrompt = p;
  if (o.timeout) setTimeout(() => { if (pendingPrompt === p) { pendingPrompt = null; $('#banner').classList.add('hidden'); hideToast(); } }, o.timeout);
  presentPrompt();
}
function presentPrompt() {
  const p = pendingPrompt;
  if (!p) return;
  if (mode === 'expanded') showBanner(p.bannerTitle || p.title, p.sub, p.actions, 0);
  else showToast({ icon: p.icon, title: p.title, sub: p.sub, actions: p.actions, duration: 0, glow: p.glow, force: true }); // needs an answer, so it shows even in Do not disturb
}
function showBanner(title, sub, actions = [], duration = 3500) {
  const b = $('#banner');
  b.innerHTML = `<b>${esc(title)}</b><span class="grow muted">${esc(sub)}</span>`;
  actions.forEach((a) => {
    const btn = document.createElement('button');
    btn.textContent = a.label;
    btn.addEventListener('click', () => { a.run(); b.classList.add('hidden'); });
    b.appendChild(btn);
  });
  b.classList.remove('hidden');
  clearTimeout(b._t);
  if (duration) b._t = setTimeout(() => b.classList.add('hidden'), duration);
}

// ---------------------------------------------------------------- clock + pill
function timeStr(d, opts = {}) {
  const s = S.settings;
  return d.toLocaleTimeString([], { hour: s.use24h ? '2-digit' : 'numeric', minute: '2-digit', second: (opts.secs ?? s.showSeconds) ? '2-digit' : undefined, hour12: !s.use24h });
}
function mediaPosition() {
  const m = S.media;
  if (!m.active) return 0;
  let p = m.position || 0;
  if (m.status === 'Playing') p += (Date.now() - (m.receivedAt || Date.now())) / 1000;
  return Math.min(p, m.duration || p);
}
function timerRemaining() {
  const t = S.timer;
  return t.running ? Math.max(0, (t.endsAt - Date.now()) / 1000) : t.remaining;
}
function renderCcBattery() {
  const b = S.battery;
  if (!$('#ccBatt')) return;
  $('#ccBatt').textContent = b ? `${Math.round(b.level * 100)}%` : 'No battery';
  $('#ccBattS').textContent = b ? (b.charging ? 'Plugged in' : 'On battery') : 'Desktop PC';
}
function batteryText() {
  const b = S.battery;
  if (!b) return '';
  return `${Math.round(b.level * 100)}%${b.charging ? ' ⚡' : ''}`;
}

function recInfo() {
  const o = S.stream && S.stream.obs;
  if (!o) return null;
  if (o.streaming) return { label: 'LIVE', since: o.streamSince };
  if (o.recording) return { label: o.recPaused ? 'PAUSED' : 'REC', since: o.recSince };
  return null;
}
const agentNeeding = () => S.agents.find((a) => a.state === 'input');
const agentWorking = () => S.agents.find((a) => a.state === 'working');

function renderPill() {
  const now = new Date();
  const L = $('#pillLeft'), C = $('#pillCenter'), R = $('#pillRight');
  const micOff = S.audio && S.audio.mic === true;
  const m = S.media;
  const playing = m.active && m.status === 'Playing';
  const rec = recInfo();
  const needs = agentNeeding();
  let left = '', center = '', right = '';

  const call = S.micUse && S.micUse.apps.length ? S.micUse : null;
  if (call) left += `<span class="pill-call ${micOff ? 'muted-call' : ''}" title="${esc(call.apps.join(', '))} is using your mic">${icon(micOff ? 'micoff' : 'mic')}${fmtDur((Date.now() - call.since) / 1000)}</span>`;
  else if (micOff) left += `<span class="pill-mic" title="Microphone muted">${icon('micoff')}</span>`;
  if (rec) left += `<span class="pill-rec">${rec.label} ${fmtDur((Date.now() - rec.since) / 1000)}</span>`;

  if (typeof FOCUS !== 'undefined' && FOCUS.phase !== 'idle') {
    center = `<span class="pill-focus">${icon('focus')}${FOCUS.phase === 'break' ? 'Break ' : ''}${fmtDur(Math.ceil(focusLeft()))}</span>`;
    right = playing ? eqHtml(true) : esc(timeStr(now, { secs: false }));
  } else if (S.timer.running) {
    if (!rec) left += `<span class="pill-dot"></span>`;
    center = `<span style="color:var(--accent)">${fmtDur(Math.ceil(timerRemaining()))}</span>`;
    right = playing ? eqHtml(true) : esc(timeStr(now, { secs: false }));
  } else if (needs) {
    center = `<span class="pill-agent">${esc(needs.name.split(' ')[0])} needs you</span>`;
    right = playing ? eqHtml(true) : esc(timeStr(now, { secs: false }));
  } else if (soonEvent()) {
    const ev = soonEvent(), mins = Math.round((ev.start - Date.now()) / 60000);
    center = `<span style="color:var(--accent)">${esc(ev.title)} ${mins <= 0 ? 'now' : 'in ' + mins + 'm'}</span>`;
    right = playing ? eqHtml(true) : esc(timeStr(now, { secs: false }));
  } else if (playing || (m.active && m.title)) {
    if (!rec && !call) left += `<span class="pill-art" style="background-image:${m.thumb ? `url('${m.thumb}')` : 'none'}"></span>`;
    const line = playing && S.settings.lyrics && S.settings.lyrics.pill ? currentLyric() : null;
    center = line ? `<span class="pill-lyric" data-k="${esc(line)}">${esc(line)}</span>` : esc(m.title || 'Playing');
    right = playing ? eqHtml(true) : esc(timeStr(now, { secs: false }));
  } else {
    if (!rec && !call) left += `<span>${esc(now.toLocaleDateString([], { weekday: 'short', day: 'numeric' }))}</span>`;
    center = esc(timeStr(now));
    const w = S.weather && S.weather.current;
    right = agentWorking() ? `<span class="spin" title="${esc(agentWorking().name)} is working"></span>` : w ? `${Math.round(w.temperature_2m)}°` : esc(batteryText());
  }
  if (L.innerHTML !== left) L.innerHTML = left;
  if (C.innerHTML !== center) C.innerHTML = center;
  if (R.innerHTML !== right) R.innerHTML = right;
}
const eqHtml = (on) => `<div class="eq ${on ? 'playing' : ''}"><span></span><span></span><span></span><span></span></div>`;

function renderTopbar() {
  const now = new Date();
  $('#topClock').textContent = timeStr(now, { secs: false });
  $('#topBattery').textContent = batteryText();
  $('#topMic').classList.toggle('hidden', !(S.audio && S.audio.mic === true));
  const call = S.micUse && S.micUse.apps.length ? S.micUse : null, tc = $('#topCall');
  tc.classList.toggle('hidden', !call);
  if (call) tc.textContent = `${call.apps[0]} · ${fmtDur((Date.now() - call.since) / 1000)}`;
  const rec = recInfo(), tr = $('#topRec');
  tr.classList.toggle('hidden', !rec);
  if (rec) tr.textContent = `● ${rec.label} ${fmtDur((Date.now() - rec.since) / 1000)}`;
  const tt = $('#topTimer');
  if (S.timer.running) { tt.classList.remove('hidden'); tt.innerHTML = icon('timer') + fmtDur(Math.ceil(timerRemaining())); }
  else tt.classList.add('hidden');
}

// ---------------------------------------------------------------- home
function renderHome() {
  const now = new Date();
  const t = timeStr(now, { secs: false });
  const parts = t.match(/^(.*?)\s?([AaPp]\.?[Mm]\.?)?$/);
  $('#bigTime').innerHTML = esc(parts ? parts[1] : t) + (parts && parts[2] ? `<small>${esc(parts[2])}</small>` : '');
  $('#bigDate').textContent = now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  renderStats();
  renderMedia();
  const next = S.reminders.filter((r) => !r.fired).sort((a, b) => a.due - b.due)[0];
  $('#nextReminder').textContent = next ? `⏰ ${next.text} · ${until(next.due)}` : '';
  renderWeather();
  renderAgentChips();
}
function setBar(el, pct) {
  el.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  el.classList.toggle('warn', pct >= 70 && pct < 90);
  el.classList.toggle('bad', pct >= 90);
}
function renderStats() {
  const st = S.stats;
  if (st) {
    setBar($('#cpuBar'), st.cpu); $('#cpuVal').textContent = `${Math.round(st.cpu)}%`;
    const mp = (100 * st.memUsed) / st.memTotal;
    setBar($('#ramBar'), mp); $('#ramVal').textContent = `${Math.round(mp)}%`;
    const h = Math.floor(st.uptime / 3600), mi = Math.floor((st.uptime % 3600) / 60);
    $('#upVal').textContent = `Up ${h}h ${mi}m · ${fmtBytes(st.memUsed)} / ${fmtBytes(st.memTotal)}`;
  }
  const b = S.battery;
  if (b) {
    const p = Math.round(b.level * 100);
    const bar = $('#batBar');
    bar.style.width = `${p}%`;
    bar.classList.toggle('bad', p <= 15 && !b.charging);
    bar.classList.toggle('warn', p > 15 && p <= 30 && !b.charging);
    $('#batVal').textContent = `${p}%${b.charging ? '⚡' : ''}`;
  }
}
function renderMedia() {
  const m = S.media;
  const has = m.active && (m.title || m.artist);
  $('#mediaEmpty').classList.toggle('hidden', !!has);
  renderLyrics();
  if (S.lyricsView && has) ensureLyrics();
  $('#mediaFull').classList.toggle('hidden', !has);
  if (!has) return;
  const art = $('#mediaArt');
  if (art._thumb !== m.thumb) {
    art._thumb = m.thumb;
    art.style.backgroundImage = m.thumb ? `url("${m.thumb}")` : '';
    art.innerHTML = m.thumb ? '' : icon('music');
  }
  $('#mediaApp').textContent = prettyApp(m.app);
  const badge = $('#mediaBadge'), appName = prettyApp(m.app);
  if (badge._app !== appName) { badge._app = appName; badge.innerHTML = icon(/chrome|edge|firefox|brave|opera|youtube/i.test(appName) ? 'globe' : 'music'); badge.title = appName; }
  $('#mediaTitle').textContent = m.title || 'Unknown title';
  $('#mediaArtist').textContent = [m.artist, m.album].filter(Boolean).join(' — ');
  const playing = m.status === 'Playing';
  $('#mediaEq').classList.toggle('playing', playing);
  $('#mediaPlayBtn').innerHTML = icon(playing ? 'pause' : 'play');
  renderMediaProgress();
}
function renderMediaProgress() {
  const m = S.media;
  if (!m.active) return;
  const pos = mediaPosition(), dur = m.duration || 0;
  $('#mediaFill').style.width = dur ? `${(100 * pos) / dur}%` : '0%';
  $('#mediaPos').textContent = fmtDur(pos);
  $('#mediaDur').textContent = dur ? '-' + fmtDur(dur - pos) : '--:--';
  $('#mediaProgress').parentElement.classList.toggle('playing-wave', m.status === 'Playing');
  $('#mediaProgress').style.cursor = m.canSeek && dur ? 'pointer' : 'default';
}
function prettyApp(id = '') {
  const s = id.toLowerCase();
  const known = { spotify: 'Spotify', chrome: 'Chrome', msedge: 'Edge', firefox: 'Firefox', brave: 'Brave', opera: 'Opera', vlc: 'VLC', zunemusic: 'Media Player', 'microsoft.media': 'Media Player', applemusic: 'Apple Music', itunes: 'iTunes', youtube: 'YouTube', foobar: 'foobar2000', amazon: 'Amazon Music' };
  for (const k of Object.keys(known)) if (s.includes(k)) return known[k];
  return id.replace(/\.exe$/i, '').split(/[!\\/.]/).filter(Boolean).pop() || 'Now playing';
}
$$('[data-media]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  const op = b.dataset.media;
  api.media(op);
  if (op === 'toggle' && S.media.active) { // optimistic UI
    S.media.position = mediaPosition(); S.media.receivedAt = Date.now();
    S.media.status = S.media.status === 'Playing' ? 'Paused' : 'Playing';
    renderMedia(); renderPill();
  }
}));
$('#mediaProgress').addEventListener('click', (e) => {
  const m = S.media;
  if (!m.canSeek || !m.duration) return;
  const r = e.currentTarget.getBoundingClientRect();
  const sec = ((e.clientX - r.left) / r.width) * m.duration;
  api.seek(sec);
  S.media.position = sec; S.media.receivedAt = Date.now();
  renderMediaProgress();
});

// ---------------------------------------------------------------- clipboard
function renderClips() {
  const list = $('#clipList');
  const q = S.clipQuery.toLowerCase();
  const f = S.clipFilter;
  const items = S.clips
    .filter((c) => (f === 'all' ? true : f === 'pinned' ? c.pinned : c.type === f))
    .filter((c) => !q || (c.text || '').toLowerCase().includes(q))
    .sort((a, b) => (b.pinned - a.pinned) || (b.time - a.time));
  if (!items.length) {
    list.innerHTML = `<div class="empty">${S.settings.clipboard ? (S.clips.length ? 'No matches.' : 'Copy something — it will appear here.') : 'Clipboard history is turned off in Settings.'}</div>`;
    return;
  }
  list.innerHTML = items.map((c) => {
    const body = c.type === 'image'
      ? `<div class="body" style="background-image:url('${c.thumb}')"></div>`
      : `<div class="body">${esc((c.text || '').slice(0, 400))}</div>`;
    const label = c.type === 'image' ? `${c.w}×${c.h}` : c.type === 'link' ? 'Link' : c.type === 'file' ? 'File' : `${(c.text || '').length} chars`;
    return `<div class="clip ${c.type} ${c.pinned ? 'pinned' : ''}" data-id="${c.id}" title="Click to copy">
      ${body}
      <div class="meta"><span>${label} · ${ago(c.time)}</span>
        <span class="acts">
          ${c.type === 'link' ? `<button data-a="open" title="Open link">${icon('folder')}</button>` : ''}
          ${c.type === 'file' ? `<button data-a="show" title="Show in folder">${icon('folder')}</button>` : ''}
          <button data-a="pin" class="${c.pinned ? 'pinon' : ''}" title="${c.pinned ? 'Unpin' : 'Pin'}">${icon('pin')}</button>
          <button data-a="del" title="Delete">${icon('trash')}</button>
        </span></div></div>`;
  }).join('');
}
$('#clipList').addEventListener('click', async (e) => {
  const card = e.target.closest('.clip');
  if (!card) return;
  const id = card.dataset.id;
  const a = e.target.closest('button')?.dataset.a;
  const c = S.clips.find((x) => x.id === id);
  if (a === 'pin') return api.clipPin(id);
  if (a === 'del') return api.clipDelete(id);
  if (a === 'open' && c) return api.openExternal(c.text.trim());
  if (a === 'show' && c) return api.showInFolder(c.text);
  if (await api.clipCopy(id)) {
    const el = $(`.clip[data-id="${id}"]`);
    if (el) { el.classList.add('copied'); setTimeout(() => el.classList.remove('copied'), 700); }
  }
});
$('#clipSearch').addEventListener('input', (e) => { S.clipQuery = e.target.value; renderClips(); });
$$('#clipFilter button').forEach((b) => b.addEventListener('click', () => {
  S.clipFilter = b.dataset.f;
  $$('#clipFilter button').forEach((x) => x.classList.toggle('on', x === b));
  renderClips();
}));
$('#clipClear').addEventListener('click', () => api.clipClear());

// ---------------------------------------------------------------- shelf
function renderShelf(items) {
  S.shelf = items || S.shelf;
  const box = $('#shelf');
  $$('.file', box).forEach((n) => n.remove());
  $('#dropHint').classList.toggle('hidden', S.shelf.length > 0);
  S.shelf.forEach((f) => {
    const el = document.createElement('div');
    el.className = 'file' + (f.exists ? '' : ' missing');
    el.draggable = f.exists;
    el.title = f.path + (f.exists ? '\nDrag out · double-click to open' : '\n(file no longer exists)');
    el.innerHTML = `${f.icon ? `<img src="${f.icon}" alt="" />` : `<div style="width:48px;height:48px;display:grid;place-items:center;color:var(--muted)">${icon(f.isDir ? 'folder' : 'tray')}</div>`}
      <div class="fname">${esc(f.name)}</div><div class="fsize">${f.isDir ? 'Folder' : esc(fmtBytes(f.size))}</div>
      <div class="facts"><button data-a="show" title="Show in folder">${icon('folder')}</button><button data-a="rm" title="Remove from shelf">${icon('x')}</button></div>`;
    el.addEventListener('dragstart', (e) => { e.preventDefault(); draggingOut = true; api.startDrag([f.path]); setTimeout(() => { draggingOut = false; }, 800); });
    el.addEventListener('dblclick', () => api.openPath(f.path));
    el.querySelector('[data-a="show"]').addEventListener('click', (e) => { e.stopPropagation(); api.showInFolder(f.path); });
    el.querySelector('[data-a="rm"]').addEventListener('click', (e) => { e.stopPropagation(); api.shelfRemove(f.path); });
    box.appendChild(el);
  });
  $('#shelfDragAll').style.visibility = S.shelf.some((f) => f.exists) ? 'visible' : 'hidden';
}
$('#shelfDragAll').addEventListener('dragstart', (e) => {
  e.preventDefault(); draggingOut = true;
  api.startDrag(S.shelf.filter((f) => f.exists).map((f) => f.path));
  setTimeout(() => { draggingOut = false; }, 800);
});
$('#shelfClear').addEventListener('click', () => api.shelfClear());

const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
document.addEventListener('dragenter', (e) => {
  if (!hasFiles(e) || draggingOut) return;
  e.preventDefault();
  dragDepth++;
  if (dragDepth === 1) { expand('shelf'); $('#shelf').classList.add('dragover'); }
});
document.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = draggingOut ? 'none' : 'copy'; } });
document.addEventListener('dragleave', (e) => {
  if (!hasFiles(e) || draggingOut) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) { $('#shelf').classList.remove('dragover'); scheduleCollapse(900); }
});
document.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  $('#shelf').classList.remove('dragover');
  if (draggingOut) return;
  const paths = [...(e.dataTransfer?.files || [])].map((f) => api.pathForFile(f)).filter(Boolean);
  if (paths.length) {
    const items = await api.shelfAdd(paths);
    renderShelf(items);
    showBanner(`Added ${paths.length} item${paths.length > 1 ? 's' : ''} to the shelf`, 'Drag them out whenever you need them.', [], 2200);
  }
});

// ---------------------------------------------------------------- reminders
function renderReminders() {
  const box = $('#remList');
  if (!S.reminders.length) { box.innerHTML = '<div class="muted small" style="padding:10px 2px">No reminders yet.</div>'; return; }
  const now = Date.now();
  const list = [...S.reminders].sort((a, b) => (b.fired - a.fired) || (a.due - b.due));
  box.innerHTML = list.map((r) => {
    const overdue = r.fired || r.due <= now;
    const when = r.fired ? 'Due ' + ago(r.due) : until(r.due);
    return `<div class="rem ${overdue ? 'overdue' : ''}" data-id="${r.id}">
      <div class="txt"><div>${esc(r.text)}</div><small>${esc(when)}${r.repeat !== 'none' ? ' · repeats ' + r.repeat : ''}</small></div>
      <button data-a="snooze" title="Snooze 10 min">${icon('snooze')}</button>
      <button data-a="done" title="Done">${icon('check')}</button>
      <button data-a="del" title="Delete">${icon('trash')}</button></div>`;
  }).join('');
}
$('#remList').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  const row = e.target.closest('.rem');
  if (!b || !row) return;
  const id = row.dataset.id;
  if (b.dataset.a === 'done') api.reminderDone(id);
  if (b.dataset.a === 'del') api.reminderDelete(id);
  if (b.dataset.a === 'snooze') api.reminderSnooze(id, 10);
});
function toLocalInput(d) { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }
$$('#remQuick button').forEach((b) => b.addEventListener('click', () => {
  let d = new Date();
  if (b.dataset.in) d = new Date(Date.now() + Number(b.dataset.in) * 60000);
  else if (b.dataset.at === 'tonight') { d.setHours(20, 0, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); }
  else if (b.dataset.at === 'tomorrow') { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); }
  $('#remWhen').value = toLocalInput(d);
  $$('#remQuick button').forEach((x) => x.classList.toggle('on', x === b));
  if ($('#remText').value.trim()) addReminder();
}));
async function addReminder() {
  const text = $('#remText').value.trim();
  const when = $('#remWhen').value;
  if (!text) { $('#remText').focus(); return; }
  if (!when) { showBanner('Pick a time', 'Use a quick chip or choose a date and time.', [], 2200); return; }
  const due = new Date(when).getTime();
  if (!(due > Date.now() - 30000)) { showBanner('That time has passed', 'Choose a time in the future.', [], 2200); return; }
  await api.reminderAdd({ text, due, repeat: $('#remRepeat').value });
  $('#remText').value = ''; $('#remWhen').value = ''; $('#remRepeat').value = 'none';
  $$('#remQuick button').forEach((x) => x.classList.remove('on'));
  showBanner('Reminder set', `${text} · ${until(due)}`, [], 2200);
}
$('#remAdd').addEventListener('click', addReminder);
$('#remText').addEventListener('keydown', (e) => { if (e.key === 'Enter') addReminder(); });

api.onReminderDue((r) => {
  const actions = [
    { label: 'Snooze 10m', run: () => api.reminderSnooze(r.id, 10) },
    { label: 'Done', primary: true, run: () => api.reminderDone(r.id) },
  ];
  showPrompt({ icon: 'bell', title: r.text, bannerTitle: '⏰ ' + r.text, sub: 'Reminder', actions, timeout: 5 * 60000, glow: true });
});

// ---------------------------------------------------------------- timer
function renderTimer() {
  const d = $('#timerDisplay');
  const rem = Math.ceil(timerRemaining());
  d.textContent = fmtDur(rem).padStart(5, '0');
  d.classList.toggle('running', S.timer.running);
  $('#timerStart').textContent = S.timer.running ? 'Pause' : (S.timer.remaining < S.timer.total ? 'Resume' : 'Start');
}
function setTimer(min) {
  S.timer = { total: min * 60, remaining: min * 60, running: false, endsAt: 0 };
  $$('#timerPresets button').forEach((b) => b.classList.toggle('on', Number(b.dataset.m) === min));
  renderTimer();
}
$$('#timerPresets button').forEach((b) => b.addEventListener('click', () => setTimer(Number(b.dataset.m))));
$('#timerCustom').addEventListener('change', (e) => { const m = Math.max(1, Math.min(600, Number(e.target.value) || 0)); if (m) setTimer(m); });
$('#timerStart').addEventListener('click', () => {
  const t = S.timer;
  if (t.running) { t.remaining = timerRemaining(); t.running = false; }
  else { if (t.remaining <= 0) t.remaining = t.total; t.endsAt = Date.now() + t.remaining * 1000; t.running = true; }
  renderTimer();
});
$('#timerReset').addEventListener('click', () => setTimer(S.timer.total / 60));
function checkTimer() {
  const t = S.timer;
  if (t.running && Date.now() >= t.endsAt) {
    t.running = false; t.remaining = 0;
    renderTimer();
    api.notify('Timer done', `${fmtDur(t.total)} timer finished`);
    api.call('alert-add', { icon: 'timer', title: "Time's up", sub: `${fmtDur(t.total)} timer finished` });
    const actions = [{ label: '+1 min', run: () => { S.timer = { total: 60, remaining: 60, running: true, endsAt: Date.now() + 60000 }; renderTimer(); } }, { label: 'OK', primary: true, run: () => setTimer(t.total / 60) }];
    showPrompt({ icon: 'timer', title: "Time's up", bannerTitle: "⏱ Time's up", sub: `${fmtDur(t.total)} timer finished`, actions, timeout: 2 * 60000, glow: true });
  }
}

// ---------------------------------------------------------------- controls
function paintRange(el) { el.style.setProperty('--p', `${((el.value - el.min) / (el.max - el.min)) * 100}%`); }
let volDragging = false, brightDragging = false;
function renderAudio() {
  const a = S.audio || {};
  const vs = $('#volSlider');
  if (a.volume != null && !volDragging) { vs.value = Math.round(a.volume * 100); paintRange(vs); }
  $('#volVal').textContent = a.volume != null ? (a.muted ? 'Muted' : `${Math.round(a.volume * 100)}%`) : '–';
  $('#volMute').querySelector('i').innerHTML = icon(a.muted ? 'volx' : 'vol');
  $('#volMute').classList.toggle('on', !!a.muted);
  $('#muteS').textContent = a.muted ? 'Muted' : 'Sound on';
  $('#volIc').innerHTML = icon(a.muted ? 'volx' : 'vol');
  const off = a.mic === true;
  $('#micCard').classList.toggle('off', off);
  $('#micBtn').innerHTML = icon(off ? 'micoff' : 'mic');
  $('#micLabel').textContent = a.mic == null ? 'No mic' : off ? 'Mic muted' : 'Mic on';
  renderCcBattery();
  renderTopbar(); renderPill();
}
function renderBright() {
  const has = S.bright != null;
  $('#brightRow').classList.toggle('hidden', !has);
  $('#noBright').classList.toggle('hidden', has);
  if (has && !brightDragging) { const b = $('#brightSlider'); b.value = S.bright; paintRange(b); $('#brightVal').textContent = `${S.bright}%`; }
}
let volThrottle = 0;
$('#volSlider').addEventListener('input', (e) => {
  volDragging = true; paintRange(e.target);
  $('#volVal').textContent = `${e.target.value}%`;
  const now = Date.now();
  if (now - volThrottle > 60) { volThrottle = now; api.setVolume(e.target.value / 100); }
});
$('#volSlider').addEventListener('change', (e) => { api.setVolume(e.target.value / 100); volDragging = false; });
$('#volMute').addEventListener('click', () => api.toggleMute());
$('#brightSlider').addEventListener('input', (e) => { brightDragging = true; paintRange(e.target); $('#brightVal').textContent = `${e.target.value}%`; });
$('#brightSlider').addEventListener('change', (e) => { api.setBrightness(Number(e.target.value)); brightDragging = false; });
$('#micCard').addEventListener('click', () => api.toggleMic());
$$('.qt[data-uri]').forEach((t) => t.addEventListener('click', () => api.openSettingsUri(t.dataset.uri)));

api.onMicToast((muted) => {
  showToast({ icon: muted ? 'micoff' : 'mic', title: muted ? 'Microphone muted' : 'Microphone on', sub: muted ? 'Muted in every app · Ctrl+Alt+M to unmute' : 'Ctrl+Alt+M to mute', duration: 1800, danger: muted });
});

// ---------------------------------------------------------------- settings
const ACCENTS = ['#34d399', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#facc15', '#f4f4f5'];
function applySettings() {
  const s = S.settings;
  const GLASS_FAMILY = ['glass', 'acrylic', 'candy', 'rose', 'lavender', 'peach', 'sakura'];
  document.body.dataset.theme = GLASS_FAMILY.includes(s.theme) ? 'glass' : s.theme === 'pureblack' ? 'black' : s.theme;
  document.body.dataset.variant = s.theme;
  if (typeof updateAurora === 'function' && window.NIGlass) setTimeout(() => updateAurora(), 0);
  document.body.dataset.style = s.style;
  document.documentElement.style.setProperty('--accent', s.accent);
  $$('#setTheme button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.theme));
  $$('#setStyle button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.style));
  $$('#setAccent button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.accent));
  $('#set24h').checked = !!s.use24h;
  $('#setSecs').checked = !!s.showSeconds;
  $('#setClip').checked = !!s.clipboard;
  $('#setLogin').checked = !!s.launchAtLogin;
  $('#setHover').value = s.hoverDelay; paintRange($('#setHover'));
  $('#setHoverVal').textContent = `${s.hoverDelay} ms`;
  if (s.weather) {
    if (document.activeElement !== $('#setCity')) $('#setCity').value = s.weather.city || '';
    $$('#setUnits button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.weather.units));
  }
  if (s.game) {
    $$('#setGameMode button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.game.mode));
    $$('#setGamePos button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.game.position));
  }
  $('#setTaskbar').checked = !!(s.taskbar && s.taskbar.enabled);
  document.body.dataset.place = s.placement || 'top';
  document.body.dataset.progress = s.progressStyle || 'wave';
  if (s.theme === 'liquid') refreshGlass(); 
  if ($('#glassSrc')) { const img = s.glass && s.glass.image; $('#glassSrc').textContent = img ? img.split(/[\\/]/).pop() : 'Your Windows wallpaper'; }
  $$('#setPlace button').forEach((b) => b.classList.toggle('on', b.dataset.v === (s.placement || 'top')));
  $$('#setDisplay button').forEach((b) => b.classList.toggle('on', b.dataset.v === (s.display || 'primary')));
  $('#setLyricsPill').checked = !!(s.lyrics && s.lyrics.pill);
  if (s.calendar) $('#setRemind').value = String(s.calendar.remind ?? 10);
  $('#setAgentNotify').checked = !!(s.agents && s.agents.notify);
}
async function saveSetting(patch) { S.settings = await api.saveSettings(patch); applySettings(); renderPill(); }
$('#setAccent').innerHTML = ACCENTS.map((c) => `<button data-v="${c}" style="background:${c}" title="${c}"></button>`).join('');
$$('#setAccent button').forEach((b) => b.addEventListener('click', () => saveSetting({ accent: b.dataset.v })));
$$('#setTheme button').forEach((b) => b.addEventListener('click', () => saveSetting({ theme: b.dataset.v })));
$$('#setStyle button').forEach((b) => b.addEventListener('click', () => saveSetting({ style: b.dataset.v })));
$('#set24h').addEventListener('change', (e) => saveSetting({ use24h: e.target.checked }));
$('#setSecs').addEventListener('change', (e) => saveSetting({ showSeconds: e.target.checked }));
$('#setClip').addEventListener('change', (e) => saveSetting({ clipboard: e.target.checked }));
$('#setLogin').addEventListener('change', (e) => saveSetting({ launchAtLogin: e.target.checked }));
$('#setHover').addEventListener('input', (e) => { paintRange(e.target); $('#setHoverVal').textContent = `${e.target.value} ms`; });
$('#setHover').addEventListener('change', (e) => saveSetting({ hoverDelay: Number(e.target.value) }));
$('#quitBtn').addEventListener('click', () => api.quit());
api.onSettings((s) => { S.settings = s; applySettings(); });

// ---------------------------------------------------------------- live data
let lastTrack = '';
api.onMedia((m) => {
  S.media = m;
  const key = m.active && (m.title || m.artist) ? `${m.title}|${m.artist}` : '';
  // announce a new track with a brief toast while the islandEl is resting
  if (key && lastTrack && key !== lastTrack && m.status === 'Playing' && mode === 'collapsed' && !S.timer.running) {
    showToast({ art: m.thumb, icon: 'music', title: m.title || 'Now playing', sub: m.artist || prettyApp(m.app), duration: 2600 });
  }
  if (key) lastTrack = key;
  renderPill();
  if (mode === 'expanded') renderMedia();
});
api.onAudio((a) => { S.audio = a; renderAudio(); });
api.onBright((b) => { S.bright = b; renderBright(); });
api.onStats((st) => { S.stats = st; if (mode === 'expanded' && S.tab === 'home') renderStats(); });
api.onClips((c) => { S.clips = c; if (S.tab === 'clipboard') renderClips(); });
api.onShelf((items) => renderShelf(items));
api.onReminders((r) => { S.reminders = r; renderReminders(); });

// ---------------------------------------------------------------- tick
setInterval(() => {
  renderPill();
  checkTimer();
  if (mode === 'expanded') {
    renderTopbar();
    if (S.tab === 'home') renderHome();
    if (S.tab === 'reminders') renderTimer();
  }
}, 500);
setInterval(() => { if (mode === 'expanded') { renderMediaProgress(); } }, 250);
setInterval(() => { if (mode === 'expanded' && S.tab === 'reminders') renderReminders(); if (S.tab === 'clipboard' && mode === 'expanded') renderClips(); }, 30000);

// ================================================================ v2 features
const copyText = (t) => navigator.clipboard.writeText(t).then(() => showBanner('Copied', '', [], 1500));

// ---------------------------------------------------------------- weather
const WMO = (code, day = 1) => {
  if (code === 0) return { i: day ? 'sun' : 'moon', t: 'Clear' };
  if (code <= 2) return { i: day ? 'cloudsun' : 'cloud', t: code === 1 ? 'Mostly clear' : 'Partly cloudy' };
  if (code === 3) return { i: 'cloud', t: 'Overcast' };
  if (code === 45 || code === 48) return { i: 'fog', t: 'Fog' };
  if (code >= 51 && code <= 57) return { i: 'rain', t: 'Drizzle' };
  if (code >= 61 && code <= 67) return { i: 'rain', t: code >= 65 ? 'Heavy rain' : 'Rain' };
  if (code >= 71 && code <= 77) return { i: 'snow', t: 'Snow' };
  if (code >= 80 && code <= 82) return { i: 'rain', t: 'Showers' };
  if (code === 85 || code === 86) return { i: 'snow', t: 'Snow showers' };
  if (code >= 95) return { i: 'storm', t: 'Thunderstorm' };
  return { i: 'cloud', t: '' };
};
function renderWeather() {
  const box = $('#weatherBox'), fc = $('#forecast');
  const w = S.weather;
  if (!w || !w.current) {
    box.innerHTML = w && w.error ? `<div class="wsub">Weather unavailable</div>` : `<div class="wsub">${icon('cloudsun')}</div><div class="wsub">Set your city</div>`;
    fc.innerHTML = '';
    return;
  }
  const c = w.current, k = WMO(c.weather_code, c.is_day);
  const d = w.daily || {};
  box.innerHTML = `<div class="wtop">${icon(k.i)}${Math.round(c.temperature_2m)}°</div>
    <div class="wsub">${esc(k.t)}</div><div class="wsub">H ${Math.round(d.temperature_2m_max?.[0])}° · L ${Math.round(d.temperature_2m_min?.[0])}°</div>
    <div class="wsub">${esc((w.place || '').split(',')[0])}${w.stale ? ' · offline' : ''}</div>`;
  box.title = `Feels like ${Math.round(c.apparent_temperature)}° · humidity ${c.relative_humidity_2m}% · wind ${Math.round(c.wind_speed_10m)} km/h`;
  fc.innerHTML = (d.time || []).slice(1, 5).map((t, i) => {
    const kk = WMO(d.weather_code[i + 1], 1);
    const rain = d.precipitation_probability_max?.[i + 1];
    return `<div class="fc" title="${esc(kk.t)}${rain != null ? ' · ' + rain + '% rain' : ''}">${new Date(t + 'T12:00').toLocaleDateString([], { weekday: 'short' })}${icon(kk.i)}<b>${Math.round(d.temperature_2m_max[i + 1])}°</b>${Math.round(d.temperature_2m_min[i + 1])}°</div>`;
  }).join('');
}
$('#weatherBox').addEventListener('click', () => { switchTab('settings'); setTimeout(() => $('#setCity').focus(), 100); });
api.on('weather', (w) => { S.weather = w; renderWeather(); renderPill(); });

let citySeq = 0, cityTimer = null;
$('#setCity').addEventListener('input', (e) => {
  clearTimeout(cityTimer);
  const q = e.target.value, seq = ++citySeq;
  cityTimer = setTimeout(async () => {
    const res = await api.call('weather-search', q);
    if (seq !== citySeq) return;
    const box = $('#cityResults');
    box.innerHTML = res.map((r, i) => `<button data-i="${i}">${esc(r.name)}<span class="muted">${esc([r.admin, r.country].filter(Boolean).join(', ') ? ' · ' + [r.admin, r.country].filter(Boolean).join(', ') : '')}</span></button>`).join('');
    box.classList.toggle('hidden', !res.length);
    $$('button', box).forEach((b) => b.addEventListener('click', async () => {
      box.classList.add('hidden');
      S.weather = await api.call('weather-set', res[Number(b.dataset.i)]);
      renderWeather(); renderPill();
      showBanner('Weather set', S.settings.weather?.city || '', [], 1800);
    }));
  }, 300);
});
$$('#setUnits button').forEach((b) => b.addEventListener('click', () => saveSetting({ weather: { ...S.settings.weather, units: b.dataset.v } })));

// ---------------------------------------------------------------- AI agents
const ST_LABEL = { off: 'Not running', idle: 'Running', working: 'Working', input: 'Needs you', done: 'Done' };
function stHtml(st) { return `<span class="st ${st}">${st === 'working' ? '<span class="spin"></span>' : ''}${ST_LABEL[st] || st}</span>`; }
function renderAgents() {
  const grid = $('#agentGrid');
  if (grid) {
    grid.innerHTML = S.agents.map((a) => `<div class="agent ${a.state}" data-id="${a.id}">
      <div class="ah"><b>${esc(a.name)}</b>${stHtml(a.state)}</div>
      <div class="amsg">${esc(a.message || (a.running ? `${a.running} process${a.running > 1 ? 'es' : ''} running` : '—'))}</div>
      <div class="muted small">${esc(a.project || '')}${a.at && a.state !== 'off' ? (a.project ? ' · ' : '') + ago(a.at) : ''}</div></div>`).join('');
  }
  $('#agentsDot').classList.toggle('on', !!agentNeeding());
  renderAgentChips();
}
function renderAgentChips() {
  const box = $('#agentChips');
  const active = S.agents.filter((a) => a.state !== 'off');
  box.innerHTML = active.slice(0, 4).map((a) => `<span class="achip" data-tab="agents">${esc(a.name)} ${stHtml(a.state)}</span>`).join('');
  $$('.achip', box).forEach((c) => c.addEventListener('click', () => switchTab('agents')));
}
$('#agentGrid').addEventListener('click', (e) => {
  const card = e.target.closest('.agent');
  if (card && (card.classList.contains('done') || card.classList.contains('input'))) api.call('agents-clear', card.dataset.id);
});
let agentInfo = null;
function renderAgentSetup() {
  if (!agentInfo) return;
  if ($('#genericCmd')) { $('#genericCmd').textContent = agentInfo.generic || ''; $('#genericCmd').title = agentInfo.generic || ''; }
  const c = agentInfo.claude, x = agentInfo.codex;
  $('#claudeSetupState').textContent = c.connected ? '· connected' : '';
  $('#claudeSetupBtn').textContent = c.connected ? 'Disconnect' : 'Connect';
  $('#codexSetupState').textContent = x.connected ? '· connected' : '';
  $('#codexSetupBtn').textContent = x.connected ? 'Disconnect' : 'Connect';
  if (!agentInfo.listening) $('#agentSetupMsg').textContent = `The status endpoint isn't running (port ${agentInfo.port} may be busy).`;
}
async function loadAgents() { agentInfo = await api.call('agents-info'); S.agents = agentInfo.agents; renderAgents(); renderAgentSetup(); }
async function agentAction(ch) {
  const r = await api.call(ch);
  agentInfo = r.info; renderAgentSetup();
  $('#agentSetupMsg').textContent = r.ok ? (r.file ? `Updated ${r.file}. Restart the agent for it to take effect.` : 'Removed.') : r.error;
}
$('#claudeSetupBtn').addEventListener('click', () => agentAction(agentInfo?.claude.connected ? 'agents-uninstall-claude' : 'agents-install-claude'));
$('#codexSetupBtn').addEventListener('click', () => agentAction(agentInfo?.codex.connected ? 'agents-uninstall-codex' : 'agents-install-codex'));
$('#genericCopy').addEventListener('click', () => agentInfo && copyText(agentInfo.generic));
api.on('agents', (list) => { S.agents = list; renderAgents(); renderPill(); });
api.on('agent-alert', (a) => {
  const input = a.kind === 'input';
  const title = input ? `${a.name} needs you` : `${a.name} finished`;
  const sub = (a.message || (input ? 'Waiting for your input' : 'Task complete')) + (a.project ? ` · ${a.project}` : '');
  if (mode === 'expanded') showBanner(title, sub, [], 5000);
  else showToast({ icon: 'bot', title, sub, duration: input ? 8000 : 4500, glow: input });
});
api.on('agents-error', (m) => showBanner('AI agents', m, [], 5000));

// ---------------------------------------------------------------- phone deck
function renderDeck() {
  const d = S.deck;
  if (!d) return;
  $('#deckToggle').checked = d.enabled;
  $('#deckPair').classList.toggle('hidden', !(d.enabled && d.qr));
  if (d.qr) $('#deckQr').src = d.qr;
  $('#deckUrl').textContent = d.pairUrl || '';
  $('#deckMsg').textContent = d.enabled && !d.url ? "No Wi-Fi network found. Connect to Wi-Fi to pair a phone." : d.enabled && !d.running ? 'Starting… if Windows asks, allow Notcher on private networks.' : '';
  $('#deckDevices').innerHTML = d.devices.length ? d.devices.map((x) => `<div class="list-item"><span class="online ${x.online ? 'on' : ''}"></span><span class="grow">${esc(x.name)}</span><span class="muted small">${x.online ? 'connected' : x.lastSeen ? ago(x.lastSeen) : ''}</span><button data-rm="${x.id}" title="Remove">${icon('x')}</button></div>`).join('') : '<div class="muted small">None yet.</div>';
  $$('#deckDevices [data-rm]').forEach((b) => b.addEventListener('click', async () => { S.deck = await api.call('deck-remove-device', b.dataset.rm); renderDeck(); }));
}
function renderPinned() {
  const box = $('#pinnedList');
  box.innerHTML = S.pinned.length ? S.pinned.map((a, i) => `<div class="list-item">${a.icon ? `<img src="${a.icon}" alt="">` : icon('folder')}<span class="grow" title="${esc(a.path)}">${esc(a.name)}</span>
    <button data-mv="${a.id}" data-dir="-1" title="Move up" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
    <button data-mv="${a.id}" data-dir="1" title="Move down" ${i === S.pinned.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
    <button data-rm="${a.id}" title="Unpin">${icon('x')}</button></div>`).join('') : '<div class="muted small">No apps pinned yet.</div>';
  $$('[data-rm]', box).forEach((b) => b.addEventListener('click', async () => { S.pinned = await api.call('pinned-remove', b.dataset.rm); renderPinned(); }));
  $$('[data-mv]', box).forEach((b) => b.addEventListener('click', async () => { S.pinned = await api.call('pinned-move', { id: b.dataset.mv, dir: Number(b.dataset.dir) }); renderPinned(); }));
}
async function loadDeck() { S.deck = await api.call('deck-info'); S.pinned = await api.call('pinned-get'); renderDeck(); renderPinned(); }
$('#deckToggle').addEventListener('change', async (e) => { S.deck = await api.call('deck-enable', e.target.checked); renderDeck(); setTimeout(loadDeck, 800); });
$('#deckNewCode').addEventListener('click', async () => { S.deck = await api.call('deck-new-code'); renderDeck(); });
$('#pinnedAdd').addEventListener('click', async () => { S.pinned = await api.call('pinned-browse'); renderPinned(); });
api.on('deck-info', (d) => { S.deck = d; renderDeck(); });
api.on('pinned', (p) => { S.pinned = p; renderPinned(); });
api.on('deck-error', (m) => showBanner('Phone deck', m, [], 6000));
api.on('deck-pair', ({ reqId, name }) => {
  const actions = [
    { label: 'Deny', run: () => api.call('deck-answer', { reqId, allow: false }) },
    { label: 'Allow', primary: true, run: () => api.call('deck-answer', { reqId, allow: true }) },
  ];
  showPrompt({ icon: 'phone', title: `Allow "${name}"?`, bannerTitle: `Allow "${name}" to control this PC?`, sub: 'Phone deck', actions, timeout: 60000, glow: true });
});

// shelf -> phone
$('#shelfPhone').addEventListener('click', async () => {
  const r = await api.call('files-share-start');
  if (r.error) { showBanner('Send to phone', r.error, [], 4000); return; }
  $('#phoneShareQr').src = r.qr;
  $('#phoneShareUrl').textContent = r.url;
  $('#phoneShare').classList.remove('hidden');
});
function stopPhoneShare() { $('#phoneShare').classList.add('hidden'); api.call('files-share-stop'); }
$('#phoneShareClose').addEventListener('click', stopPhoneShare);

// ---------------------------------------------------------------- stream
function stateText(st, extra) {
  const map = { off: ['', ''], connecting: ['connecting…', ''], reconnecting: ['reconnecting…', 'bad'], live: ['connected', 'ok'], connected: ['connected', 'ok'], waiting: ['waiting for OBS…', ''], error: ['error', 'bad'] };
  const [t, c] = map[st] || [st, ''];
  return { t: extra ? `${t} — ${extra}` : t, c };
}
function setState(el, st, extra) { const x = stateText(st, extra); el.textContent = x.t; el.className = x.c; }
function renderStream() {
  const s = S.stream;
  if (!s) return;
  setState($('#twState'), s.twitch.state);
  setState($('#ytState'), s.youtube.state, s.youtube.error || s.youtube.title);
  setState($('#obsState'), s.obs.state, s.obs.error || (s.obs.recording ? 'recording' : s.obs.streaming ? 'live' : ''));
  const rb = $('#obsRecBtn');
  rb.classList.toggle('on', !!s.obs.recording);
  rb.textContent = s.obs.recording ? '■ Stop recording' : '● Record';
  rb.disabled = s.obs.state !== 'connected';
  $('#streamDot').classList.toggle('on', !!recInfo());
}
function chatLine(m) {
  return `<div class="cmsg"><span class="src ${m.src}"></span><span class="u" style="color:${/^#[0-9a-f]{3,6}$/i.test(m.color) ? m.color : 'var(--accent)'}">${esc(m.user)}</span>${esc(m.text)}</div>`;
}
function renderChat() {
  const box = $('#chatList');
  if (!S.chat.length) return;
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = S.chat.slice(-60).map(chatLine).join('');
  if (atBottom) box.scrollTop = box.scrollHeight;
}
function fillStreamForm() {
  const st = S.settings.stream;
  $('#twInput').value = st.twitch || '';
  $('#ytInput').value = st.youtube || '';
  $('#ytKey').value = st.youtubeKey || '';
  $('#obsOn').checked = !!st.obs.enabled;
  $('#obsHost').value = st.obs.host || '';
  $('#obsPort').value = st.obs.port || '';
  $('#obsPass').value = st.obs.password || '';
}
async function loadStream() {
  fillStreamForm();
  S.stream = await api.call('stream-status');
  S.chat = await api.call('chat-history');
  renderStream(); renderChat();
}
$('#streamSave').addEventListener('click', async () => {
  const cfg = {
    twitch: $('#twInput').value.trim(), youtube: $('#ytInput').value.trim(), youtubeKey: $('#ytKey').value.trim(),
    obs: { enabled: $('#obsOn').checked, host: $('#obsHost').value.trim() || '127.0.0.1', port: Number($('#obsPort').value) || 4455, password: $('#obsPass').value },
  };
  S.settings.stream = { ...S.settings.stream, ...cfg, obs: { ...S.settings.stream.obs, ...cfg.obs } };
  S.stream = await api.call('stream-save', cfg);
  renderStream();
  showBanner('Saved', 'Connecting…', [], 1500);
});
$('#obsRecBtn').addEventListener('click', () => api.emit('obs-toggle-record'));
$('#chatDrawerBtn').addEventListener('click', () => api.emit('chat-drawer'));
api.on('stream-status', (s) => { S.stream = s; renderStream(); renderPill(); });
api.on('chat-message', (m) => { S.chat.push(m); if (S.chat.length > 200) S.chat.shift(); if (S.tab === 'stream' && mode === 'expanded') renderChat(); });
api.on('chat-cleared', () => { S.chat = []; $('#chatList').innerHTML = ''; });
api.on('stream-alert', (a) => {
  const t = { 'rec-start': ['Recording started', 'OBS'], 'rec-stop': ['Recording saved', a.path || 'OBS'], 'live-start': ["You're live", 'OBS'], 'live-stop': ['Stream ended', 'OBS'] }[a.kind];
  if (t) showToast({ icon: 'broadcast', title: t[0], sub: t[1], duration: 3000, danger: a.kind === 'rec-start' || a.kind === 'live-start' });
});

// ---------------------------------------------------------------- game strip + taskbar settings
async function loadGameStatus() {
  const g = await api.call('game-status');
  $('#pmPath').textContent = g.presentmonPath ? g.presentmonPath : 'Not set — FPS hidden (CPU, GPU and RAM still show)';
}
$$('#setGameMode button').forEach((b) => b.addEventListener('click', () => saveSetting({ game: { ...S.settings.game, mode: b.dataset.v } })));
$$('#setGamePos button').forEach((b) => b.addEventListener('click', () => saveSetting({ game: { ...S.settings.game, position: b.dataset.v } })));
$('#pmBrowse').addEventListener('click', async () => { await api.call('game-browse-presentmon'); loadGameStatus(); });
api.on('game-error', (m) => showBanner('Game strip', m, [], 8000));
$('#setTaskbar').addEventListener('change', async (e) => {
  const s = await api.call('taskbar-set', e.target.checked);
  S.settings.taskbar = s;
  if (e.target.checked) showBanner('Taskbar replaced', 'Ctrl+Alt+T brings the Windows taskbar back at any time.', [], 5000);
});
$('#setAgentNotify').addEventListener('change', (e) => saveSetting({ agents: { ...S.settings.agents, notify: e.target.checked } }));

// ================================================================ v3 features
// ---------------------------------------------------------------- notification center
function renderAlerts() {
  const unread = S.alerts.filter((a) => !a.read).length;
  const c = $('#bellCount');
  c.textContent = unread > 9 ? '9+' : unread;
  c.classList.toggle('hidden', !unread);
  const box = $('#alertsList');
  if (!box) return;
  box.innerHTML = S.alerts.length ? S.alerts.slice(0, 50).map((a) => `<div class="alert ${a.read ? '' : 'unread'}">${icon(a.icon || 'bell')}<div class="grow"><div>${esc(a.title)}</div><small>${esc(a.sub || '')}${a.sub ? ' · ' : ''}${ago(a.at)}</small></div></div>`).join('') : '<div class="muted small" style="padding:16px 0;text-align:center">No notifications</div>';
}
$('#bellBtn').addEventListener('click', async (e) => {
  e.stopPropagation();
  const p = $('#alertsPanel');
  const open = p.classList.contains('hidden');
  p.classList.toggle('hidden', !open);
  renderAlerts();
  if (open) S.alerts = await api.call('alerts-read');
  setTimeout(renderAlerts, 1200);
});
$('#alertsClear').addEventListener('click', async () => { S.alerts = await api.call('alerts-clear'); renderAlerts(); });
document.addEventListener('click', (e) => { if (!e.target.closest('#alertsPanel') && !e.target.closest('#bellBtn')) $('#alertsPanel').classList.add('hidden'); });
api.on('alerts', (a) => { S.alerts = a; renderAlerts(); });

// ---------------------------------------------------------------- call timer
api.on('mic-use', (m) => { S.micUse = m || { apps: [] }; renderPill(); });
api.on('mic-call', (m) => {
  showToast({ icon: 'mic', title: `${m.apps.join(', ')} is using your mic`, sub: 'Call timer started · Ctrl+Alt+M mutes', duration: 3500 });
});

// ---------------------------------------------------------------- lyrics
function currentLyric() {
  const L = S.lyrics;
  if (!L || !L.synced || !L.synced.length) return null;
  const t = mediaPosition() + 0.25;
  let i = -1;
  for (let k = 0; k < L.synced.length; k++) { if (L.synced[k].t <= t) i = k; else break; }
  return i >= 0 ? L.synced[i].text || '♪' : null;
}
function lyricsTrackKey() { const m = S.media; return m && m.active ? `${m.title}|${m.artist}` : ''; }
async function ensureLyrics() {
  if (S.lyrics && S.lyrics.track === lyricsTrackKey()) return;
  S.lyrics = { track: lyricsTrackKey(), loading: true };
  renderLyrics();
  const r = await api.call('lyrics-get').catch(() => null);
  if (r && r.track === lyricsTrackKey()) { S.lyrics = r; renderLyrics(); }
}
let lyricIdx = -2;
function renderLyrics() {
  const box = $('#lyricsBox'), card = $('#mediaCard');
  const on = S.lyricsView && S.media.active && S.media.title;
  $('#lyricsBtn').classList.toggle('on', !!S.lyricsView);
  $('#lyricsBtn').style.display = S.media.active && S.media.title ? '' : 'none';
  box.classList.toggle('hidden', !on);
  card.classList.toggle('lyrics-on', !!on);
  if (!on) return;
  const L = S.lyrics;
  if (!L || L.loading) { box.innerHTML = '<div class="note">Finding lyrics…</div>'; lyricIdx = -2; return; }
  if (L.error) { box.innerHTML = `<div class="note">${esc(L.error)}</div>`; return; }
  if (L.instrumental) { box.innerHTML = '<div class="note">♪ Instrumental</div>'; return; }
  if (L.synced && L.synced.length) {
    if (!box.querySelector('.inner') || box.dataset.track !== L.track) {
      box.dataset.track = L.track;
      box.innerHTML = `<div class="inner">${L.synced.map((l) => `<div class="ln">${esc(l.text || '♪')}</div>`).join('')}</div>`;
      lyricIdx = -2;
    }
    followLyrics();
    return;
  }
  if (L.plain) { box.innerHTML = `<div class="plain">${esc(L.plain)}</div>`; return; }
  box.innerHTML = '<div class="note">No lyrics found for this song.</div>';
}
function followLyrics() {
  const L = S.lyrics, box = $('#lyricsBox');
  if (!L || !L.synced || !L.synced.length || box.classList.contains('hidden') || !box.clientHeight) return;
  const t = mediaPosition() + 0.25;
  let i = -1;
  for (let k = 0; k < L.synced.length; k++) { if (L.synced[k].t <= t) i = k; else break; }
  if (i === lyricIdx && box.clientHeight === followLyrics.h) return;   // recompute after the panel finishes opening
  lyricIdx = i;
  followLyrics.h = box.clientHeight;
  const lines = box.querySelectorAll('.ln');
  lines.forEach((el, k) => el.classList.toggle('on', k === i));
  const target = lines[Math.max(0, i)];
  if (target) box.querySelector('.inner').style.transform = `translateY(${box.clientHeight / 2 - target.offsetTop - target.offsetHeight / 2}px)`;
}
$('#lyricsBtn').addEventListener('click', async (e) => {
  e.stopPropagation();
  S.lyricsView = !S.lyricsView;
  if (S.lyricsView !== !!S.settings.lyrics?.view) saveSetting({ lyrics: { ...S.settings.lyrics, view: S.lyricsView } });
  renderLyrics();
  if (S.lyricsView) ensureLyrics();
});
api.on('lyrics', (r) => { if (r && r.track === lyricsTrackKey()) { S.lyrics = r; renderLyrics(); } });
setInterval(() => {
  if (mode === 'expanded' && S.tab === 'home' && S.lyricsView) { if (S.lyrics && S.lyrics.track !== lyricsTrackKey()) ensureLyrics(); followLyrics(); }
  if (S.settings.lyrics && S.settings.lyrics.pill && S.media.status === 'Playing' && (!S.lyrics || S.lyrics.track !== lyricsTrackKey())) ensureLyrics();
}, 300);
$('#setLyricsPill').addEventListener('change', (e) => { saveSetting({ lyrics: { ...S.settings.lyrics, pill: e.target.checked } }); if (e.target.checked) ensureLyrics(); });

// ---------------------------------------------------------------- calendar
const CAL = { month: new Date(new Date().getFullYear(), new Date().getMonth(), 1), sel: new Date(new Date().setHours(0, 0, 0, 0)), events: [], feeds: [], errors: {} };
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
function soonEvent() { const e = S.nextEvent; if (!e) return null; const d = e.start - Date.now(); return d <= 15 * 60000 && d > -5 * 60000 ? e : null; }
async function loadCalendar() {
  const y = CAL.month.getFullYear(), mo = CAL.month.getMonth();
  const first = new Date(y, mo, 1), start = new Date(y, mo, 1 - ((first.getDay() + 6) % 7));
  const end = new Date(start); end.setDate(start.getDate() + 42);
  const r = await api.call('cal-range', { from: start.getTime(), to: end.getTime() });
  CAL.events = r.events; CAL.feeds = r.feeds; CAL.errors = r.errors || {};
  renderCalendar(start);
}
function renderCalendar(start) {
  const mo = CAL.month.getMonth();
  $('#calTitle').textContent = CAL.month.toLocaleDateString([], { month: 'long', year: 'numeric' });
  const today = new Date();
  let html = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const evs = CAL.events.filter((e) => sameDay(new Date(e.start), d)).slice(0, 3);
    html += `<div class="d ${d.getMonth() !== mo ? 'other' : ''} ${sameDay(d, today) ? 'today' : ''} ${sameDay(d, CAL.sel) ? 'sel' : ''}" data-t="${d.getTime()}">${d.getDate()}<span class="dots">${evs.map((e) => `<i style="background:${esc(e.color || 'var(--accent)')}"></i>`).join('')}</span></div>`;
  }
  $('#calMonth').innerHTML = html;
  $$('#calMonth .d').forEach((el) => el.addEventListener('click', () => { CAL.sel = new Date(Number(el.dataset.t)); renderCalendar(start); }));
  // selected day
  $('#dayTitle').textContent = CAL.sel.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const day = CAL.events.filter((e) => sameDay(new Date(e.start), CAL.sel) || (e.allDay && e.start <= CAL.sel.getTime() && e.end > CAL.sel.getTime()));
  const fmtT = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('#dayList').innerHTML = day.length ? day.map((e) => `<div class="evt"><i style="background:${esc(e.color || 'var(--accent)')}"></i><div class="grow"><div>${esc(e.title)}</div><small>${e.allDay ? 'All day' : fmtT(e.start) + ' – ' + fmtT(e.end)}${e.location ? ' · ' + esc(e.location) : ''} · ${esc(e.source)}${e.repeat && e.repeat !== 'none' ? ' · ' + e.repeat : ''}</small></div>${e.localId ? `<button data-del="${e.localId}" title="Delete">${icon('trash')}</button>` : ''}</div>`).join('') : '<div class="muted small">Nothing on this day.</div>';
  $$('#dayList [data-del]').forEach((b) => b.addEventListener('click', async () => { await api.call('cal-delete', b.dataset.del); loadCalendar(); }));
  // feeds
  $('#feedList').innerHTML = CAL.feeds.map((f) => `<span class="feed ${CAL.errors[f.id] ? 'err' : ''}" title="${esc(CAL.errors[f.id] || f.url)}"><i style="background:${esc(f.color)}"></i>${esc(f.name)}<button data-rm="${f.id}">${icon('x')}</button></span>`).join('');
  $$('#feedList [data-rm]').forEach((b) => b.addEventListener('click', async () => { await api.call('cal-feed-remove', b.dataset.rm); loadCalendar(); }));
}
$('#calPrev').addEventListener('click', () => { CAL.month = new Date(CAL.month.getFullYear(), CAL.month.getMonth() - 1, 1); loadCalendar(); });
$('#calNext').addEventListener('click', () => { CAL.month = new Date(CAL.month.getFullYear(), CAL.month.getMonth() + 1, 1); loadCalendar(); });
$('#calToday').addEventListener('click', () => { const t = new Date(); CAL.month = new Date(t.getFullYear(), t.getMonth(), 1); CAL.sel = new Date(t.setHours(0, 0, 0, 0)); loadCalendar(); });
$('#evAdd').addEventListener('click', async () => {
  const title = $('#evTitle').value.trim();
  if (!title) { $('#evTitle').focus(); return; }
  const [sh, sm] = ($('#evStart').value || '10:00').split(':').map(Number);
  const [eh, em] = ($('#evEnd').value || '11:00').split(':').map(Number);
  const start = new Date(CAL.sel); start.setHours(sh, sm, 0, 0);
  const end = new Date(CAL.sel); end.setHours(eh, em, 0, 0);
  await api.call('cal-add', { title, start: start.getTime(), end: end.getTime(), repeat: $('#evRepeat').value });
  $('#evTitle').value = '';
  loadCalendar();
  showBanner('Event added', `${title} · ${start.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`, [], 2000);
});
$('#evTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#evAdd').click(); });
$('#feedAdd').addEventListener('click', async () => {
  const url = $('#feedUrl').value.trim();
  if (!url) return;
  const colors = ['#60a5fa', '#f472b6', '#fb923c', '#a78bfa', '#facc15'];
  let name = 'Calendar';
  try { const u = new URL(url.replace(/^webcal:/i, 'https:')); name = /google/.test(u.hostname) ? 'Google' : /outlook|office|live/.test(u.hostname) ? 'Outlook' : /icloud/.test(u.hostname) ? 'iCloud' : u.hostname.split('.').slice(-2, -1)[0]; } catch { showBanner('Calendar', "That isn't a web link.", [], 3000); return; }
  showBanner('Adding calendar…', '', [], 1500);
  const r = await api.call('cal-feed-add', { url, name, color: colors[CAL.feeds.length % colors.length] });
  showBanner(r.ok ? 'Calendar added' : "Couldn't load that calendar", r.ok ? `${r.count} events` : r.error, [], 4000);
  if (r.ok) $('#feedUrl').value = '';
  loadCalendar();
});
$('#setRemind').addEventListener('change', (e) => saveSetting({ calendar: { ...S.settings.calendar, remind: Number(e.target.value) } }));
api.on('calendar-changed', () => { if (S.tab === 'calendar' && mode === 'expanded') loadCalendar(); });
api.on('calendar-next', (e) => { S.nextEvent = e; renderPill(); });
api.on('calendar-alert', (e) => {
  const when = new Date(e.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  showToast({ icon: 'calendar', title: e.title, sub: `${when}${e.location ? ' · ' + e.location : ''}`, duration: 8000, glow: true });
});

// ---------------------------------------------------------------- web drawer
async function loadWeb() {
  const sites = await api.call('web-sites');
  $('#webList').innerHTML = sites.length ? sites.map((x) => `<div class="list-item">${icon('globe')}<span class="grow" title="${esc(x.url)}">${esc(x.name)}</span><button data-open="${x.id}" title="Open">${icon('up')}</button><button data-rm="${x.id}" title="Remove">${icon('x')}</button></div>`).join('') : '<div class="muted small">No sites yet. Add one on the right.</div>';
  $$('#webList [data-open]').forEach((b) => b.addEventListener('click', () => { api.emit('web-open', b.dataset.open); collapse(); }));
  $$('#webList [data-rm]').forEach((b) => b.addEventListener('click', async () => { await api.call('web-remove', b.dataset.rm); loadWeb(); }));
}
async function addSite(name, url) {
  const r = await api.call('web-add', { name, url });
  if (r.error) { showBanner('Web drawer', r.error, [], 3000); return; }
  loadWeb();
}
$('#webAdd').addEventListener('click', () => { const u = $('#webUrl').value.trim(); if (!u) return; addSite($('#webName').value.trim(), u); $('#webUrl').value = ''; $('#webName').value = ''; });
$('#webUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#webAdd').click(); });
$$('#webQuick button').forEach((b) => b.addEventListener('click', () => addSite(b.dataset.n, b.dataset.u)));
$('#webOpen').addEventListener('click', () => { api.emit('web-open'); collapse(); });

// ---------------------------------------------------------------- desktop: widgets, wallpaper, taskbar
const W_ICON = { bigdate: 'calendar', visualizer: 'music', disks: 'cpu', clock: 'clock', worldclock: 'globe', weather: 'cloudsun', todo: 'list', photos: 'photo', battery: 'battery', timer: 'timer', stats: 'cpu', calendar: 'calendar' };
async function loadDesktop() {
  const r = await api.call('widgets-list');
  $('#widgetGallery').innerHTML = r.types.map((t) => `<button data-add="${t.id}" title="Add ${esc(t.name)} to the desktop">${icon(W_ICON[t.id] || 'desktop')}${esc(t.name)}</button>`).join('');
  $$('#widgetGallery [data-add]').forEach((b) => b.addEventListener('click', async () => { renderWidgetList(await api.call('widgets-add', b.dataset.add)); showBanner('Widget added', 'Drag it anywhere on your desktop.', [], 2000); }));
  renderWidgetList(r.widgets);
  const wp = await api.call('wallpaper-status');
  $('#wpOn').checked = !!wp.enabled;
  $('#wpFile').textContent = wp.file ? wp.file.split(/[\\/]/).pop() : 'No video chosen';
  $('#wpFile').title = wp.file || '';
  $$('#wpFit button').forEach((b) => b.classList.toggle('on', b.dataset.v === (wp.fit || 'cover')));
  $('#wpSound').checked = wp.muted === false;
  $('#wpBattery').checked = wp.pauseOnBattery !== false;
  const tb = S.settings.taskbar || {};
  $('#tbOn').checked = !!tb.enabled;
  $$('#tbStyle button').forEach((b) => b.classList.toggle('on', b.dataset.v === (tb.style || 'notch')));
  $('#tbMagnify').checked = tb.magnify !== false;
}
function renderWidgetList(list) {
  $('#widgetList').innerHTML = list.length ? list.map((w) => `<div class="list-item">${icon(W_ICON[w.type] || 'desktop')}<span class="grow">${esc(w.name)}${w.locked ? ' · locked' : ''}</span><button data-rm="${w.id}" title="Remove">${icon('x')}</button></div>`).join('') : '<div class="muted small">None yet. Click one above.</div>';
  $$('#widgetList [data-rm]').forEach((b) => b.addEventListener('click', async () => renderWidgetList(await api.call('widgets-remove', b.dataset.rm))));
}
api.on('widgets', (l) => { if (S.tab === 'desktop') renderWidgetList(l); });
$('#wpBrowse').addEventListener('click', async () => { await api.call('wallpaper-browse'); loadDesktop(); });
$('#wpOn').addEventListener('change', async (e) => {
  const st = await api.call('wallpaper-status');
  if (e.target.checked && !st.file) { e.target.checked = false; await api.call('wallpaper-browse'); return loadDesktop(); }
  await api.call('wallpaper-set', { enabled: e.target.checked });
});
$$('#wpFit button').forEach((b) => b.addEventListener('click', async () => { await api.call('wallpaper-set', { fit: b.dataset.v }); loadDesktop(); }));
$('#wpSound').addEventListener('change', (e) => api.call('wallpaper-set', { muted: !e.target.checked }));
$('#wpBattery').addEventListener('change', (e) => api.call('wallpaper-set', { pauseOnBattery: e.target.checked }));
api.on('wallpaper-error', (m) => showBanner('Live wallpaper', m, [], 7000));
$('#tbOn').addEventListener('change', async (e) => { S.settings.taskbar = await api.call('taskbar-set', e.target.checked); $('#setTaskbar').checked = e.target.checked; });
$$('#tbStyle button').forEach((b) => b.addEventListener('click', async () => { await saveSetting({ taskbar: { ...S.settings.taskbar, style: b.dataset.v } }); loadDesktop(); }));
$('#tbMagnify').addEventListener('change', (e) => saveSetting({ taskbar: { ...S.settings.taskbar, magnify: e.target.checked } }));

// ---------------------------------------------------------------- position settings
$$('#setPlace button').forEach((b) => b.addEventListener('click', () => saveSetting({ placement: b.dataset.v })));
$$('#setDisplay button').forEach((b) => b.addEventListener('click', () => saveSetting({ display: b.dataset.v })));


// ================================================================ v4 features
// ---------------------------------------------------------------- quick toggles (real Wi-Fi / Bluetooth / power mode)
const Q = { radios: { wifi: null, bt: null }, power: null };
function renderQuick() {
  const r = Q.radios;
  $('#qtWifi').classList.toggle('on', r.wifi === true);
  $('#qtWifiS').textContent = r.wifi == null ? 'Not available' : r.wifi ? 'On' : 'Off';
  $('#qtBt').classList.toggle('on', r.bt === true);
  $('#qtBtS').textContent = r.bt == null ? 'Not available' : r.bt ? 'On' : 'Off';
  $$('#qtPower button').forEach((b) => b.classList.toggle('on', b.dataset.v === Q.power));
}
$('#qtWifi').addEventListener('click', () => { if (Q.radios.wifi == null) return api.openSettingsUri('ms-settings:network-wifi'); Q.radios.wifi = !Q.radios.wifi; renderQuick(); api.emit('radio-set', { kind: 'wifi', on: Q.radios.wifi }); });
$('#qtBt').addEventListener('click', () => { if (Q.radios.bt == null) return api.openSettingsUri('ms-settings:bluetooth'); Q.radios.bt = !Q.radios.bt; renderQuick(); api.emit('radio-set', { kind: 'bt', on: Q.radios.bt }); });
$$('#qtPower button').forEach((b) => b.addEventListener('click', () => { Q.power = b.dataset.v; renderQuick(); api.emit('power-set', b.dataset.v); }));
api.on('radios', (r) => { Q.radios = r; renderQuick(); });
api.on('power', (m) => { Q.power = m; renderQuick(); });
api.call('quick-state').then((q) => { if (q) { Q.radios = q.radios || Q.radios; Q.power = q.power; renderQuick(); } }).catch(() => {});

// ---------------------------------------------------------------- liquid glass
let glassTimer = null, glassBusy = false;
async function refreshGlass() {
  clearTimeout(glassTimer);
  if (!S.settings || S.settings.theme !== 'liquid') { $('#glassBg').style.backgroundImage = ''; return; }
  if (!glassBusy) {
    glassBusy = true;
    const g = await api.call('glass-snapshot').catch(() => null);
    glassBusy = false;
    if (g) {
      const bg = $('#glassBg');
      const isl = islandEl.getBoundingClientRect();
      // place the snapshot so it lines up with the real screen behind the island
      bg.style.backgroundImage = `url("${g.url}")`;
      bg.style.backgroundSize = `${g.w}px ${g.h}px`;
      bg.style.backgroundPosition = `${g.x - window.screenX - isl.left + 30}px ${g.y - window.screenY - isl.top + 30}px`;
    }
  }
  glassTimer = setTimeout(refreshGlass, mode === 'collapsed' ? 5000 : 2500);
}
const _applyClass = applyClass;
applyClass = function (m) { _applyClass(m); if (S.settings && S.settings.theme === 'liquid') setTimeout(refreshGlass, 380); };

// ---------------------------------------------------------------- agent usage limits
const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n || 0));
const inTime = (t) => { if (!t) return ''; const m = Math.max(0, Math.round((t - Date.now()) / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
function meter(pct) { return `<div class="meter"><div class="${pct >= 90 ? 'bad' : pct >= 70 ? 'warn' : ''}" style="width:${Math.min(100, pct)}%"></div></div>`; }
async function loadUsage(force) {
  const u = await api.call('agents-usage', !!force).catch(() => null);
  if (!u) return;
  const c = u.claude, x = u.codex;
  $('#usageClaude').innerHTML = `<div class="uh"><b>Claude Code usage</b><span class="muted small">from local logs</span></div>` + (!c.found ? '<div class="muted small">No Claude Code activity in the last 7 days.</div>'
    : c.block ? `<div class="row2"><span>Current 5-hour block</span><span>resets in ${inTime(c.block.resetAt)} · ${new Date(c.block.resetAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div>
      <div class="row2"><span class="big2" style="color:var(--text)">${fmtTok(c.block.total)} tokens</span><span>${c.block.messages} replies · ${fmtTok(c.block.output)} written</span></div>
      <div class="row2"><span>Last 7 days</span><span>${fmtTok(c.week.total)} tokens · ${c.week.messages} replies</span></div>`
    : `<div class="row2"><span>No active 5-hour block</span><span>ready to go</span></div><div class="row2"><span>Last 7 days</span><span>${fmtTok(c.week.total)} tokens · ${c.week.messages} replies</span></div>`);
  const w = (label, r) => r ? `<div class="row2"><span>${label}</span><span>${r.usedPercent}% used${r.resetAt ? ' · resets in ' + inTime(r.resetAt) : ''}</span></div>${meter(r.usedPercent)}` : '';
  $('#usageCodex').innerHTML = `<div class="uh"><b>Codex limits</b><span class="muted small">as reported by Codex</span></div>` + (x.primary || x.secondary
    ? w(x.primary && x.primary.windowMinutes && x.primary.windowMinutes > 1440 ? 'Weekly' : '5-hour window', x.primary) + w('Weekly', x.secondary) + `<div class="muted small">Updated ${ago(x.at)}</div>`
    : `<div class="muted small">${x.found ? "Codex hasn't reported its limits yet. Send it a message and check back." : 'No Codex activity in the last 8 days.'}</div>`);
}
const _loadAgents = loadAgents;
loadAgents = async function () { await _loadAgents(); loadUsage(); };
setInterval(() => { if (mode === 'expanded' && S.tab === 'agents') loadUsage(); }, 60000);

// ---------------------------------------------------------------- Dock + menu bar options (Desktop tab)
const _loadDesktop = loadDesktop;
loadDesktop = async function () {
  await _loadDesktop();
  const tb = S.settings.taskbar || {};
  const st = tb.style || 'dock';
  $$('#tbStyle button').forEach((b) => b.classList.toggle('on', b.dataset.v === st));
  $$('#tbPos button').forEach((b) => b.classList.toggle('on', b.dataset.v === (tb.position || 'bottom')));
  $('.dock-opts').style.display = st === 'dock' ? '' : 'none';
  const ah = tb.autohide === 'smart' ? 'smart' : tb.autohide ? 'on' : 'off';
  $$('#tbAuto button').forEach((b) => b.classList.toggle('on', b.dataset.v === ah));
  $('#mbOn').checked = !!(S.settings.menubar && S.settings.menubar.enabled);
};
$$('#tbPos button').forEach((b) => b.addEventListener('click', async () => { await saveSetting({ taskbar: { ...S.settings.taskbar, position: b.dataset.v } }); loadDesktop(); }));
$$('#tbAuto button').forEach((b) => b.addEventListener('click', async () => { await saveSetting({ taskbar: { ...S.settings.taskbar, autohide: b.dataset.v === 'smart' ? 'smart' : b.dataset.v === 'on' } }); loadDesktop(); }));
$('#mbOn').addEventListener('change', async (e) => { S.settings.menubar = await api.call('menubar-set', e.target.checked); if (e.target.checked) showBanner('Menu bar on', 'The island now sits in it like a MacBook notch.', [], 3000); });


// ---------------------------------------------------------------- Glass theme: aurora colours
// album art colours while music plays, otherwise a palette that follows the time of day
let auroraKey = '';
async function updateAurora() {
  if (!window.NIGlass) return;
  const m = S.media;
  const key = m && m.active && m.thumb ? 'art:' + m.thumb.length + (m.title || '') : 'time:' + new Date().getHours();
  if (key === auroraKey) return;
  auroraKey = key;
  let colors = null;
  if (key.startsWith('art:')) colors = await NIGlass.fromImage(m.thumb);
  NIGlass.setAurora(document.documentElement, colors || NIGlass.timePalette());
}
api.onMedia(() => updateAurora());
setInterval(updateAurora, 5 * 60000);
updateAurora();

// glass backdrop for widgets / Dock / menu bar
function renderGlassSrc() { const img = S.settings.glass && S.settings.glass.image; $('#glassSrc').textContent = img ? img.split(/[\\/]/).pop() : 'Your Windows wallpaper'; }
$('#glassChoose').addEventListener('click', async () => { S.settings.glass = await api.call('glass-choose'); renderGlassSrc(); });
$('#glassReset').addEventListener('click', async () => { S.settings.glass = await api.call('glass-reset'); renderGlassSrc(); });


// ================================================================ v5: Calls tab
const CALL = { devices: { out: [], in: [] }, micStream: null, camStream: null, audioCtx: null };
function renderCalls() {
  const micOff = S.audio && S.audio.mic === true;
  const call = S.micUse && S.micUse.apps.length ? S.micUse : null;
  const m = $('#callMic');
  m.classList.toggle('muted', micOff);
  m.innerHTML = icon(micOff ? 'micoff' : 'mic');
  $('#callMicLabel').textContent = S.audio.mic == null ? 'No microphone' : micOff ? 'Muted' : 'Live';
  $('#callMicLabel').classList.toggle('muted-text', micOff);
  $('#callMicSub').textContent = micOff ? 'Click to talk · Ctrl+Alt+M' : 'Click to mute · Ctrl+Alt+M';
  $('#callTime').textContent = call ? fmtDur((Date.now() - call.since) / 1000) : '0:00';
  const b = $('#callBadge');
  b.className = 'call-badge' + (call ? (micOff ? ' muted' : ' live') : micOff ? ' muted' : '');
  b.textContent = call ? (micOff ? 'Muted' : 'On call') : micOff ? 'Muted' : 'No call';
  $('#callApp').textContent = call ? call.apps.join(', ') + ' is using your mic' : '';
  $('#callsDot').classList.toggle('on', !!call);
}
function fillDevices() {
  const fill = (sel, list) => {
    const cur = sel.value;
    sel.innerHTML = list.length ? list.map((d) => `<option value="${esc(d.id)}" ${d.def ? 'selected' : ''}>${esc(d.name)}</option>`).join('') : '<option>Default device</option>';
    if (!list.some((d) => d.def) && cur) sel.value = cur;
  };
  fill($('#devOut'), CALL.devices.out);
  fill($('#devIn'), CALL.devices.in);
}
$('#callMic').addEventListener('click', () => api.toggleMic());
$('#devOut').addEventListener('change', (e) => api.emit('device-set', e.target.value));
$('#devIn').addEventListener('change', (e) => api.emit('device-set', e.target.value));
api.on('devices', (d) => { CALL.devices = d; fillDevices(); });

// speaker test: a short chime on the default output, with the meter following it
$('#testSpk').addEventListener('click', () => {
  const ctx = CALL.audioCtx || (CALL.audioCtx = new AudioContext());
  const t0 = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0 + i * 0.16); g.gain.linearRampToValueAtTime(0.22, t0 + i * 0.16 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.16 + 0.5);
    o.connect(g).connect(ctx.destination); o.start(t0 + i * 0.16); o.stop(t0 + i * 0.16 + 0.55);
  });
  const meter = $('#spkMeter'); let k = 0;
  const iv = setInterval(() => { k++; meter.style.width = `${Math.max(0, 70 - Math.abs(18 - k) * 4) + Math.random() * 20}%`; if (k > 34) { clearInterval(iv); meter.style.width = '0'; } }, 30);
});

// mic test: live level meter for 6 seconds
$('#testMic').addEventListener('click', async () => {
  if (CALL.micStream) return;
  try {
    CALL.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch { showBanner('Microphone', "Couldn't open the microphone. Check Windows privacy settings for microphone access.", [], 5000); return; }
  const ctx = CALL.audioCtx || (CALL.audioCtx = new AudioContext());
  const src = ctx.createMediaStreamSource(CALL.micStream), an = ctx.createAnalyser();
  an.fftSize = 512; src.connect(an);
  const buf = new Uint8Array(an.fftSize), meter = $('#micMeter'), btn = $('#testMic');
  btn.textContent = 'Listening…';
  const end = Date.now() + 6000;
  const tick = () => {
    an.getByteTimeDomainData(buf);
    let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
    const lvl = Math.min(100, (peak / 128) * 160);
    meter.style.width = lvl + '%';
    $('#callMic').classList.toggle('speaking', lvl > 18);
    if (Date.now() < end && CALL.micStream) requestAnimationFrame(tick);
    else { stopMic(); }
  };
  tick();
});
function stopMic() {
  if (CALL.micStream) CALL.micStream.getTracks().forEach((t) => t.stop());
  CALL.micStream = null;
  $('#micMeter').style.width = '0'; $('#testMic').textContent = 'Test'; $('#callMic').classList.remove('speaking');
}

// camera check
$('#camBtn').addEventListener('click', async () => {
  try { CALL.camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } }); }
  catch { showBanner('Camera', "Couldn't open a camera. It may be in use by another app, or blocked in Windows privacy settings.", [], 5000); return; }
  $('#camVideo').srcObject = CALL.camStream;
  $('#camName').textContent = CALL.camStream.getVideoTracks()[0]?.label || 'Camera';
  $('#camOverlay').classList.remove('hidden');
});
function stopCam() { if (CALL.camStream) CALL.camStream.getTracks().forEach((t) => t.stop()); CALL.camStream = null; $('#camVideo').srcObject = null; $('#camOverlay').classList.add('hidden'); }
$('#camClose').addEventListener('click', stopCam);
setInterval(() => { if (mode === 'expanded' && S.tab === 'calls') renderCalls(); else $('#callsDot').classList.toggle('on', !!(S.micUse && S.micUse.apps.length)); }, 500);


// ================================================================ v5: palette (themes, colour, scrubber, shape, size)
const TINTS = {
  rose: ['#fb7185', '#f472b6', '#c084fc'], peach: ['#fdba74', '#fb7185', '#f472b6'], mint: ['#6ee7b7', '#5eead4', '#93c5fd'],
  lavender: ['#c4b5fd', '#a5b4fc', '#f0abfc'], ocean: ['#38bdf8', '#22d3ee', '#818cf8'], sand: ['#fcd34d', '#fdba74', '#a8a29e'], mono: ['#a1a1aa', '#52525b', '#d4d4d8'],
  roseDeep: ['#e11d48', '#be123c', '#fb7185'], sakura: ['#fbcfe8', '#f9a8d4', '#fda4af'], candy: ['#f472b6', '#60a5fa', '#c084fc'], acrylic: ['#3f3f46', '#27272a', '#52525b'],
};
const _updateAurora = updateAurora;
updateAurora = async function () {
  let tint = S.settings && S.settings.tint;
  const VAR_TINT = { rose: 'roseDeep', lavender: 'lavender', peach: 'peach', sakura: 'sakura', candy: 'candy', acrylic: 'acrylic' };
  if ((!tint || tint === 'auto') && S.settings && VAR_TINT[S.settings.theme] && !(S.media && S.media.active && S.media.thumb && S.settings.theme === 'candy')) tint = VAR_TINT[S.settings.theme];
  if (tint && tint !== 'auto' && TINTS[tint]) { auroraKey = 'tint:' + tint; NIGlass.setAurora(document.documentElement, TINTS[tint]); }
  else { if (auroraKey.startsWith('tint:')) auroraKey = ''; await _updateAurora(); }
  // optional: accent follows the album art
  if (S.settings && S.settings.accentFromArt && S.media && S.media.active && S.media.thumb) {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--a1').trim();
    if (c) document.documentElement.style.setProperty('--accent', c);
  } else if (S.settings) document.documentElement.style.setProperty('--accent', S.settings.accent);
};
function renderPalette() {
  const st = S.settings;
  $$('#ppTheme button').forEach((b) => b.classList.toggle('on', b.dataset.v === st.theme));
  $$('#ppTint button').forEach((b) => b.classList.toggle('on', b.dataset.v === (st.tint || 'auto')));
  $$('#ppProgress button').forEach((b) => b.classList.toggle('on', b.dataset.v === (st.progressStyle || 'wave')));
  $$('#ppShape button').forEach((b) => b.classList.toggle('on', b.dataset.v === st.style));
  $$('#ppSize button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === Number(st.size || 1)));
  $('#ppArtAccent').checked = !!st.accentFromArt;
}
$('#paletteBtn').addEventListener('click', (e) => { e.stopPropagation(); $('#alertsPanel').classList.add('hidden'); const p = $('#palettePanel'); p.classList.toggle('hidden'); renderPalette(); });
document.addEventListener('click', (e) => { if (!e.target.closest('#palettePanel') && !e.target.closest('#paletteBtn')) $('#palettePanel').classList.add('hidden'); });
const ppSave = async (patch) => { await saveSetting(patch); renderPalette(); auroraKey = ''; updateAurora(); };
$$('#ppTheme button').forEach((b) => b.addEventListener('click', () => ppSave({ theme: b.dataset.v })));
$$('#ppTint button').forEach((b) => b.addEventListener('click', () => ppSave({ tint: b.dataset.v })));
$$('#ppProgress button').forEach((b) => b.addEventListener('click', () => ppSave({ progressStyle: b.dataset.v })));
$$('#ppShape button').forEach((b) => b.addEventListener('click', () => ppSave({ style: b.dataset.v })));
$$('#ppSize button').forEach((b) => b.addEventListener('click', () => ppSave({ size: Number(b.dataset.v) })));
$('#ppArtAccent').addEventListener('change', (e) => ppSave({ accentFromArt: e.target.checked }));
// inline volume in the music card
$('#miniVol').addEventListener('input', (e) => { paintRange(e.target); api.setVolume(e.target.value / 100); });
$('#miniVolBtn').addEventListener('click', () => api.toggleMute());
api.onAudio((a) => { if (a.volume != null && document.activeElement !== $('#miniVol')) { $('#miniVol').value = Math.round(a.volume * 100); paintRange($('#miniVol')); } $('#miniVolBtn').innerHTML = icon(a.muted ? 'volx' : 'vol'); });


// ================================================================ v5: Launcher
const LAUNCH = { apps: null, sel: 0, filtered: [] };
async function loadLauncher(force) {
  if (!LAUNCH.apps || force) { $('#appGrid').innerHTML = '<div class="muted small">Loading your apps…</div>'; LAUNCH.apps = await api.call('apps-list', { force: !!force }).catch(() => []); }
  renderLauncher();
  setTimeout(() => $('#appSearch').focus(), 60);
}
// sharp shell icons (also for Store apps and shortcuts), fetched as tiles scroll into view
const HI_ICONS = new Map(), HI_ASKED = new Set();
const hiObserver = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    hiObserver.unobserve(e.target);
    const id = e.target.dataset.id; if (HI_ASKED.has(id)) continue; HI_ASKED.add(id);
    const a = (LAUNCH.apps || []).find((x) => x.id === id); if (!a) continue;
    api.call('tb-wicon', a.kind === 'aumid' ? 'aumid:' + a.target : a.target).then((url) => {
      if (!url) return; HI_ICONS.set(id, url);
      $$(`#appGrid .app-tile[data-id="${CSS.escape(id)}"]`).forEach((t) => { const o = t.querySelector('img, .ph'); if (o) { const im = document.createElement('img'); im.src = url; im.alt = ''; o.replaceWith(im); } });
    }).catch(() => { });
  }
}, { root: null });
function appTile(a, i) {
  const hi = HI_ICONS.get(a.id);
  if (hi) return `<button class="app-tile ${i === LAUNCH.sel ? 'sel' : ''}" data-id="${esc(a.id)}" title="${esc(a.name)}"><img src="${hi}" alt=""><span>${esc(a.name)}</span></button>`;
  return `<button class="app-tile ${i === LAUNCH.sel ? 'sel' : ''}" data-id="${esc(a.id)}" title="${esc(a.name)}">${a.icon ? `<img src="${a.icon}" alt="">` : `<span class="ph">${esc(a.name.charAt(0).toUpperCase())}</span>`}<span>${esc(a.name)}</span></button>`;
}
function renderLauncher() {
  const q = $('#appSearch').value.trim().toLowerCase();
  const apps = LAUNCH.apps || [];
  let html = '';
  if (!apps.length) { $('#appGrid').innerHTML = `<div class="muted small">${navigator.userAgent.includes('Windows') ? 'No apps found.' : 'The app list comes from the Windows Start menu.'}</div>`; return; }
  if (q) {
    const score = (a) => { const n = a.name.toLowerCase(); return n.startsWith(q) ? 0 : n.split(/\s+/).some((w) => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : 9; };
    LAUNCH.filtered = apps.filter((a) => score(a) < 9).sort((a, b) => score(a) - score(b) || b.uses - a.uses);
    html = LAUNCH.filtered.length ? LAUNCH.filtered.slice(0, 60).map(appTile).join('') : '<div class="muted small">No matching apps.</div>';
  } else {
    const freq = apps.filter((a) => a.uses > 0).sort((a, b) => b.uses - a.uses).slice(0, 7);
    LAUNCH.filtered = [...freq, ...apps];
    html = (freq.length ? '<div class="app-section">Frequent</div>' + freq.map(appTile).join('') + '<div class="app-section">All apps</div>' : '') +
      apps.map((a, i) => appTile(a, i + freq.length)).join('');
  }
  $('#appGrid').innerHTML = html;
  $$('#appGrid .app-tile').forEach((b) => {
    if (!HI_ASKED.has(b.dataset.id)) hiObserver.observe(b);
    b.addEventListener('click', () => launchApp(b.dataset.id));
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); const a = apps.find((x) => x.id === b.dataset.id); if (a && a.kind !== 'aumid') { api.call('pinned-add-path', a.target); showBanner('Pinned', `${a.name} is now in the Dock and phone launcher.`, [], 2200); } });
  });
}
async function launchApp(id) {
  const a = (LAUNCH.apps || []).find((x) => x.id === id);
  if (!a) return;
  await api.call('app-launch', id);
  a.uses++;
  $('#appSearch').value = '';
  collapse();
}
$('#appSearch').addEventListener('input', () => { LAUNCH.sel = 0; renderLauncher(); });
$('#appSearch').addEventListener('keydown', (e) => {
  const n = LAUNCH.filtered.length;
  if (e.key === 'Enter' && n) { e.preventDefault(); launchApp(LAUNCH.filtered[Math.min(LAUNCH.sel, n - 1)].id); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); LAUNCH.sel = Math.min(n - 1, LAUNCH.sel + (e.key === 'ArrowDown' ? 7 : 1)); renderLauncher(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); LAUNCH.sel = Math.max(0, LAUNCH.sel - (e.key === 'ArrowUp' ? 7 : 1)); renderLauncher(); }
});
$('#appRefresh').addEventListener('click', () => loadLauncher(true));

// ================================================================ v5: Focus
const FOCUS = { phase: 'idle', minutes: 25, endsAt: 0, startedAt: 0, total: 0 };
const focusing = () => FOCUS.phase === 'focus';
function focusLeft() { return FOCUS.phase === 'idle' ? FOCUS.minutes * 60 : Math.max(0, (FOCUS.endsAt - Date.now()) / 1000); }
function renderFocus() {
  const left = focusLeft();
  $('#focusTime').textContent = fmtDur(Math.ceil(left)).padStart(5, '0');
  $('#focusState').textContent = FOCUS.phase === 'focus' ? 'Focusing' : FOCUS.phase === 'break' ? 'Break' : 'Ready to focus';
  const frac = FOCUS.phase === 'idle' ? 0 : 1 - left / FOCUS.total;
  $('#focusProg').style.strokeDashoffset = String(326.7 * (1 - frac));
  $('#focusRing').classList.toggle('break', FOCUS.phase === 'break');
  $('#focusStart').textContent = FOCUS.phase === 'idle' ? 'Start focus' : FOCUS.phase === 'break' ? 'Skip break' : 'Restart';
  $$('#focusPresets button').forEach((b) => b.classList.toggle('on', Number(b.dataset.m) === FOCUS.minutes));
  $('#focusDot').classList.toggle('on', FOCUS.phase !== 'idle');
}
async function renderFocusStats() {
  const st = await api.call('focus-stats').catch(() => null);
  if (!st) return;
  const h = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
  $('#fsToday').textContent = h(st.today); $('#fsSessions').textContent = st.sessions; $('#fsStreak').textContent = st.streak;
  const max = Math.max(30, ...st.days.map((d) => d.minutes));
  $('#fsWeek').innerHTML = st.days.map((d, i) => `<div class="d ${i === 6 ? 'today' : ''}"><i style="height:${Math.max(3, (d.minutes / max) * 44)}px" title="${d.minutes} min"></i>${new Date(d.day + 'T12:00').toLocaleDateString([], { weekday: 'narrow' })}</div>`).join('');
}
function startFocus() {
  FOCUS.phase = 'focus'; FOCUS.total = FOCUS.minutes * 60; FOCUS.startedAt = Date.now(); FOCUS.endsAt = Date.now() + FOCUS.total * 1000;
  renderFocus(); renderPill();
}
function endFocus(completed) {
  if (FOCUS.phase === 'focus') {
    const mins = Math.round((Date.now() - FOCUS.startedAt) / 60000);
    if (mins > 0) api.call('focus-log', mins).then(renderFocusStats);
  }
  if (completed && FOCUS.phase === 'focus') {
    const br = (S.settings.focus && S.settings.focus.breakMinutes) || 5;
    FOCUS.phase = 'break'; FOCUS.total = br * 60; FOCUS.endsAt = Date.now() + FOCUS.total * 1000;
    showToast({ icon: 'focus', title: 'Focus session done', sub: `${FOCUS.minutes} min · take a ${br} min break`, duration: 6000, glow: true, force: true });
    api.notify('Focus session done', `Take a ${br} minute break.`);
  } else if (completed && FOCUS.phase === 'break') {
    FOCUS.phase = 'idle';
    showToast({ icon: 'focus', title: 'Break over', sub: 'Ready for another session?', actions: [{ label: 'Start', primary: true, run: startFocus }], duration: 10000, force: true });
  } else FOCUS.phase = 'idle';
  renderFocus(); renderPill();
}
$$('#focusPresets button').forEach((b) => b.addEventListener('click', () => { FOCUS.minutes = Number(b.dataset.m); saveSetting({ focus: { ...S.settings.focus, minutes: FOCUS.minutes } }); if (FOCUS.phase === 'idle') renderFocus(); else renderFocus(); }));
$('#focusStart').addEventListener('click', () => (FOCUS.phase === 'break' ? endFocus(false) || startFocus() : startFocus()));
$('#focusStop').addEventListener('click', () => endFocus(false));
$('#focusDnd').addEventListener('change', (e) => saveSetting({ focus: { ...S.settings.focus, dnd: e.target.checked } }));
$('#winFocus').addEventListener('click', () => api.openSettingsUri('ms-settings:quiethours'));
setInterval(() => {
  if (FOCUS.phase !== 'idle' && Date.now() >= FOCUS.endsAt) endFocus(true);
  if (mode === 'expanded' && S.tab === 'focus') renderFocus();
}, 500);
// Do not disturb: while focusing, toasts are skipped (they're still kept in the bell)
const _showToast = showToast;
showToast = function (o) {
  if (focusing() && S.settings.focus && S.settings.focus.dnd && !o.force) return;
  return _showToast(o);
};

// ================================================================ v5: choose which tabs show
const TAB_NAMES = { home: 'Home', clipboard: 'Clipboard', shelf: 'Shelf', reminders: 'Reminders & timer', calendar: 'Calendar', controls: 'Controls', calls: 'Calls', launcher: 'Apps', focus: 'Focus', agents: 'AI agents', deck: 'Phone', stream: 'Stream', web: 'Web drawer', desktop: 'Desktop', settings: 'Settings' };
function applyTabs() {
  const hidden = new Set(S.settings.tabsHidden || []);
  $$('#tabs button').forEach((b) => { b.style.display = hidden.has(b.dataset.tab) ? 'none' : ''; });
  const box = $('#tabToggles');
  box.innerHTML = $$('#tabs button').filter((b) => !['home', 'settings'].includes(b.dataset.tab))
    .map((b) => `<button data-t="${b.dataset.tab}" class="${hidden.has(b.dataset.tab) ? 'off' : ''}" title="${esc(TAB_NAMES[b.dataset.tab] || b.dataset.tab)}${hidden.has(b.dataset.tab) ? ' (hidden)' : ''}">${b.querySelector('svg') ? b.querySelector('svg').outerHTML : ''}</button>`).join('');
  $$('#tabToggles button').forEach((b) => b.addEventListener('click', () => {
    const h = new Set(S.settings.tabsHidden || []);
    if (h.has(b.dataset.t)) h.delete(b.dataset.t); else h.add(b.dataset.t);
    saveSetting({ tabsHidden: [...h] }).then(applyTabs);
  }));
}

// ---------------------------------------------------------------- boot
(async function boot() {
  paintIcons();
  const init = await api.init();
  Object.assign(S, { settings: init.settings, clips: init.clips, reminders: init.reminders, media: init.media || { active: false }, audio: init.audio || {}, bright: init.bright });
  if (S.media.active && S.media.title) lastTrack = `${S.media.title}|${S.media.artist}`;
  $('#verText').textContent = `v${init.version}`;
  applySettings();
  switchTab('home');
  setTimer(5);
  renderAudio(); renderBright(); renderReminders(); renderPill();
  api.shelfGet().then(renderShelf);
  api.call('weather-get').then((w) => { S.weather = w; renderWeather(); renderPill(); }).catch(() => {});
  api.call('agents-info').then((i) => { agentInfo = i; S.agents = i.agents; renderAgents(); }).catch(() => {});
  api.call('stream-status').then((s) => { S.stream = s; renderStream(); }).catch(() => {});
  S.alerts = init.alerts || []; S.micUse = init.micUse || { apps: [] }; renderAlerts();
  S.lyricsView = !!(S.settings.lyrics && S.settings.lyrics.view);
  api.call('cal-upcoming', 12).then((l) => { S.nextEvent = l[0] || null; renderPill(); }).catch(() => {});
  try {
    const b = await navigator.getBattery();
    const upd = () => { S.battery = { level: b.level, charging: b.charging }; renderPill(); renderCcBattery(); };
    upd();
    ['levelchange', 'chargingchange'].forEach((ev) => b.addEventListener(ev, upd));
  } catch { /* desktop without battery */ }
  FOCUS.minutes = (S.settings.focus && S.settings.focus.minutes) || 25;
  applyTabs();
  if (!init.extra) setTimeout(() => showToast({ icon: 'home', title: 'Notcher is running', sub: 'Hover here to open · Ctrl+Alt+Space', duration: 2600 }), 600);
  refreshGlass();
})();
