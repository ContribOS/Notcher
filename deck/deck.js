/* Notcher — phone deck (runs in the phone's browser) */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const buzz = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { } };
const store = {
  get: (k) => { try { return localStorage.getItem('ni.' + k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('ni.' + k, v); } catch { } },
};

// ---------------------------------------------------------------- identity
let deviceId = store.get('device');
if (!deviceId) { deviceId = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); store.set('device', deviceId); }
const ua = navigator.userAgent;
const deviceName = store.get('name') || (/iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? ((/;\s*([^;)]+?)\s+Build\//.exec(ua) || [])[1] || 'Android phone') : 'Phone');
const params = new URLSearchParams(location.search);
let pairKey = params.get('k') || '';

// ---------------------------------------------------------------- connection
let ws = null, retry = null, stop = false;
function status(text, cls) { const s = $('#status'); s.className = 'status ' + (cls || ''); $('#statusText').textContent = text; }
function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

function connect() {
  clearTimeout(retry);
  const q = new URLSearchParams({ d: deviceId, n: deviceName, t: store.get('token') || '', k: pairKey });
  ws = new WebSocket(`ws://${location.host}/ws?${q}`);
  status('Connecting…', 'wait');
  ws.onopen = () => status('Connecting…', 'wait');
  ws.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.t === 'waiting') status(m.message, 'wait');
    else if (m.t === 'paired') {
      store.set('token', m.token);
      pairKey = '';
      history.replaceState(null, '', location.pathname); // drop the one-time key from the address bar
    } else if (m.t === 'hello') status(`Connected to ${m.host}`, 'ok');
    else if (m.t === 'media') renderMedia(m.media);
    else if (m.t === 'audio') renderAudio(m.audio);
    else if (m.t === 'apps') renderApps(m.apps);
    else if (m.t === 'error') { status(m.message, 'bad'); if (m.error === 'pair' || m.error === 'denied') stop = true; }
  };
  ws.onclose = (e) => {
    if (e.code === 4001 || e.code === 4003) stop = true;
    if (e.code === 4004) { store.set('token', ''); status('This phone was removed on the PC. Scan the QR code again.', 'bad'); stop = true; }
    if (e.code === 4002) status('Phone deck is turned off on the PC.', 'bad');
    if (stop) return;
    if (!/Connected|turned off/.test($('#statusText').textContent) || e.code !== 4002) status('Reconnecting…', 'wait');
    retry = setTimeout(connect, 3000);
  };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && (!ws || ws.readyState > 1) && !stop) connect(); });

// ---------------------------------------------------------------- tabs
$$('nav button').forEach((b) => b.addEventListener('click', () => {
  $$('nav button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === b.dataset.tab));
  buzz(5);
}));

// ---------------------------------------------------------------- trackpad
const pad = $('#pad');
const sens = $('#sens');
sens.value = store.get('sens') || sens.value;
sens.addEventListener('change', () => store.set('sens', sens.value));

const touches = new Map();
let startTime = 0, moved = 0, maxFingers = 0, lastTap = 0, dragging = false, scrollAcc = 0, hscrollAcc = 0;

pad.addEventListener('pointerdown', (e) => {
  pad.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 1) {
    startTime = Date.now(); moved = 0; maxFingers = 1;
    // double-tap-and-hold starts a drag
    if (Date.now() - lastTap < 280) { dragging = true; send({ t: 'btn', b: 'l', a: 'down' }); buzz(15); }
  }
  maxFingers = Math.max(maxFingers, touches.size);
});
pad.addEventListener('pointermove', (e) => {
  const p = touches.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  moved += Math.abs(dx) + Math.abs(dy);
  if (touches.size === 1) {
    const k = Number(sens.value);
    // a little acceleration: fast swipes travel further
    const accel = 1 + Math.min(1.5, Math.hypot(dx, dy) / 25);
    send({ t: 'move', dx: dx * k * accel, dy: dy * k * accel });
  } else if (touches.size === 2) {
    scrollAcc += dy / 2; hscrollAcc += dx / 2; // two fingers: scroll (each finger reports, so halve)
    if (Math.abs(scrollAcc) >= 4 || Math.abs(hscrollAcc) >= 8) {
      send({ t: 'scroll', dy: Math.round(scrollAcc * 6), dx: Math.round(-hscrollAcc * 6) });
      scrollAcc = 0; hscrollAcc = 0;
    }
  }
});
function endTouch(e) {
  if (!touches.has(e.pointerId)) return;
  touches.delete(e.pointerId);
  if (touches.size) return;
  const quick = Date.now() - startTime < 220 && moved < 14;
  if (dragging) { send({ t: 'btn', b: 'l', a: 'up' }); dragging = false; lastTap = 0; return; }
  if (quick && maxFingers >= 2) { send({ t: 'btn', b: 'r' }); buzz(); lastTap = 0; }
  else if (quick) { send({ t: 'btn', b: 'l' }); buzz(); lastTap = Date.now(); }
}
pad.addEventListener('pointerup', endTouch);
pad.addEventListener('pointercancel', endTouch);
$$('[data-btn]').forEach((b) => b.addEventListener('click', () => { send({ t: 'btn', b: b.dataset.btn }); buzz(); }));

// ---------------------------------------------------------------- keys
$$('[data-key]').forEach((b) => b.addEventListener('click', () => { send({ t: 'key', k: b.dataset.key }); buzz(); }));
function sendText() {
  const v = $('#typeText').value;
  if (!v) return;
  send({ t: 'text', s: v });
  $('#typeText').value = '';
  buzz();
}
$('#typeSend').addEventListener('click', sendText);
$('#typeText').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendText(); send({ t: 'key', k: 'enter' }); } });

// ---------------------------------------------------------------- media
let media = {};
function renderMedia(m) {
  media = { ...media, ...m };
  if (m.thumb !== undefined) $('#art').style.backgroundImage = m.thumb ? `url("${m.thumb}")` : '';
  $('#mTitle').textContent = media.active ? (media.title || 'Playing') : 'Nothing playing';
  $('#mArtist').textContent = media.active ? [media.artist, media.album].filter(Boolean).join(' — ') : '';
  $('#playBtn').textContent = media.status === 'Playing' ? '⏸' : '▶';
}
$$('[data-media]').forEach((b) => b.addEventListener('click', () => { send({ t: 'media', op: b.dataset.media }); buzz(); }));
let volDragging = false;
function renderAudio(a) {
  if (a.volume != null && !volDragging) $('#vol').value = Math.round(a.volume * 100);
  $('#volVal').textContent = a.volume != null ? (a.muted ? 'Muted' : Math.round(a.volume * 100) + '%') : '–';
  $('#muteBtn').textContent = a.muted ? '🔇' : '🔊';
}
let volT = 0;
$('#vol').addEventListener('input', (e) => {
  volDragging = true;
  $('#volVal').textContent = e.target.value + '%';
  if (Date.now() - volT > 80) { volT = Date.now(); send({ t: 'vol', v: e.target.value / 100 }); }
});
$('#vol').addEventListener('change', (e) => { send({ t: 'vol', v: e.target.value / 100 }); volDragging = false; });
$('#muteBtn').addEventListener('click', () => { send({ t: 'mute' }); buzz(); });

// ---------------------------------------------------------------- apps
function renderApps(apps) {
  const box = $('#apps');
  if (!apps.length) { box.innerHTML = '<div class="empty">Pin apps on the PC (island → Phone tab) to launch them from here.</div>'; return; }
  box.innerHTML = '';
  for (const a of apps) {
    const b = document.createElement('button');
    b.className = 'app';
    b.innerHTML = (a.icon ? `<img src="${a.icon}" alt="">` : `<div class="ph">${(a.name || '?')[0].toUpperCase()}</div>`) + '<span></span>';
    b.querySelector('span').textContent = a.name;
    b.addEventListener('click', () => { send({ t: 'launch', id: a.id }); buzz(15); });
    box.appendChild(b);
  }
}


// ---------------------------------------------------------------- modes: games (hold keys), slides, movies
document.querySelectorAll('.modeseg button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.modeseg button').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('.mode').forEach((m) => m.classList.toggle('hidden', m.dataset.m !== b.dataset.mode));
  buzz(5);
}));
document.querySelectorAll('[data-hold]').forEach((b) => {
  const k = b.dataset.hold;
  const down = (e) => { e.preventDefault(); if (b.classList.contains('held')) return; b.classList.add('held'); send({ t: 'kdown', k }); buzz(6); };
  const up = (e) => { e.preventDefault(); if (!b.classList.contains('held')) return; b.classList.remove('held'); send({ t: 'kup', k }); };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});
// release anything held if the page is hidden
document.addEventListener('visibilitychange', () => { if (document.hidden) document.querySelectorAll('[data-hold].held').forEach((b) => { b.classList.remove('held'); send({ t: 'kup', k: b.dataset.hold }); }); });

setInterval(() => send({ t: 'ping' }), 20000);
connect();
