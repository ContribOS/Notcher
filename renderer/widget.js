/* Notcher — desktop widget (one page, renders by type) */
const api = window.island;
const card = document.getElementById('card');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const WX_ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  cloud: '<path d="M17.5 19H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 12 3.5 3.5 0 0 1 17.5 19z"/>',
  cloudsun: '<path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M19.1 4.9l-1.4 1.4"/><path d="M15.9 12.6A4 4 0 1 0 8.2 10"/><path d="M17 21H9a4 4 0 1 1 .9-7.9A5 5 0 0 1 19.6 15 3 3 0 0 1 17 21z"/>',
  rain: '<path d="M17.5 15H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 8 3.5 3.5 0 0 1 17.5 15z"/><path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2"/>',
  snow: '<path d="M17.5 15H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 8 3.5 3.5 0 0 1 17.5 15z"/><path d="M8 19h.01M12 19h.01M16 19h.01M10 22h.01M14 22h.01"/>',
  storm: '<path d="M17.5 15H8a5 5 0 1 1 1-9.9A6 6 0 0 1 20.6 8 3.5 3.5 0 0 1 17.5 15z"/><path d="M13 15l-3 4h4l-3 4"/>',
  fog: '<path d="M4 10h16M3 14h18M5 18h14M7 6h10"/>',
};
const WMO = (c, day = 1) => c === 0 ? { i: day ? 'sun' : 'moon', t: 'Clear' } : c <= 2 ? { i: day ? 'cloudsun' : 'cloud', t: 'Partly cloudy' } : c === 3 ? { i: 'cloud', t: 'Overcast' }
  : c === 45 || c === 48 ? { i: 'fog', t: 'Fog' } : c >= 51 && c <= 67 ? { i: 'rain', t: 'Rain' } : c >= 71 && c <= 77 ? { i: 'snow', t: 'Snow' }
  : c >= 80 && c <= 82 ? { i: 'rain', t: 'Showers' } : c === 85 || c === 86 ? { i: 'snow', t: 'Snow showers' } : c >= 95 ? { i: 'storm', t: 'Thunderstorm' } : { i: 'cloud', t: '' };
const fmtDur = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };

let P = null;          // payload from main
let tick = null;
const st = { stats: null, battery: null, timer: { total: 300, left: 300, run: false, end: 0 }, photoIdx: 0, photoTimer: null, month: new Date() };

document.addEventListener('contextmenu', (e) => { e.preventDefault(); api.emit('widget-menu'); });

function timeStr(d, opts = {}) {
  const h24 = P.settings.use24h;
  return d.toLocaleTimeString([], { hour: h24 ? '2-digit' : 'numeric', minute: '2-digit', hour12: !h24, ...opts });
}

// ---------------------------------------------------------------- renderers
const R = {
  clock() {
    const d = new Date();
    const t = timeStr(d), m = t.match(/^(.*?)\s?([AaPp]\.?[Mm]\.?)?$/);
    card.innerHTML = `<div class="center"><div class="big">${esc(m ? m[1] : t)}${m && m[2] ? `<small>${esc(m[2])}</small>` : ''}</div>
      <div class="muted" style="margin-top:8px;font-size:14px">${esc(d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }))}</div></div>`;
  },
  worldclock() {
    const zones = (P.widget.opts && P.widget.opts.zones) || [];
    const now = new Date();
    const here = now.getTimezoneOffset();
    card.innerHTML = `<div class="label">World clock</div><div style="margin-top:4px;overflow:auto;flex:1">${zones.map((z) => {
      try {
        const t = now.toLocaleTimeString([], { timeZone: z, hour: P.settings.use24h ? '2-digit' : 'numeric', minute: '2-digit', hour12: !P.settings.use24h });
        const hour = +now.toLocaleString('en-US', { timeZone: z, hour: 'numeric', hour12: false });
        const local = new Date(now.toLocaleString('en-US', { timeZone: z }));
        const diffH = Math.round(((local - new Date(now.toLocaleString('en-US'))) / 3600000) * 2) / 2;
        const city = z.split('/').pop().replace(/_/g, ' ');
        return `<div class="zone"><div><div>${esc(city)}</div><div class="dn">${hour >= 6 && hour < 18 ? '☀ day' : '☾ night'} · ${diffH === 0 ? 'same time' : (diffH > 0 ? '+' : '') + diffH + 'h'}</div></div><b>${esc(t)}</b></div>`;
      } catch { return `<div class="zone"><div class="muted">Unknown: ${esc(z)}</div></div>`; }
    }).join('')}</div>`;
    void here;
  },
  weather() {
    const w = P.weather;
    if (!w || !w.current) { card.innerHTML = `<div class="center muted" style="text-align:center">Set your city in the island:<br/>Settings → Weather</div>`; return; }
    const c = w.current, k = WMO(c.weather_code, c.is_day), d = w.daily || {};
    card.innerHTML = `<div class="label">${esc((w.place || '').split(',')[0])}</div>
      <div class="wx" style="margin-top:6px">${svg(WX_ICONS[k.i])}<div><div class="big" style="font-size:40px">${Math.round(c.temperature_2m)}°</div><div class="muted">${esc(k.t)} · H ${Math.round(d.temperature_2m_max[0])}° L ${Math.round(d.temperature_2m_min[0])}°</div></div></div>
      <div class="fc">${(d.time || []).slice(1, 5).map((t, i) => { const kk = WMO(d.weather_code[i + 1], 1); return `<div>${new Date(t + 'T12:00').toLocaleDateString([], { weekday: 'short' })}${svg(WX_ICONS[kk.i])}<b>${Math.round(d.temperature_2m_max[i + 1])}°</b></div>`; }).join('')}</div>`;
  },
  todo() {
    const todos = P.todos || [];
    const left = todos.filter((t) => !t.done).length;
    card.innerHTML = `<div class="row"><div class="label grow">To-do · ${left} left</div>${todos.some((t) => t.done) ? '<button id="clr" style="font-size:11px;padding:2px 8px">Clear done</button>' : ''}</div>
      <ul>${todos.map((t) => `<li class="${t.done ? 'done' : ''}" data-id="${t.id}"><span class="chk"></span><span class="t">${esc(t.text)}</span><button class="x" title="Delete">✕</button></li>`).join('') || '<div class="muted" style="padding:10px 0">Nothing to do 🎉</div>'}</ul>
      <input id="new" placeholder="Add a task and press Enter" maxlength="200" />`;
    card.querySelectorAll('li').forEach((li) => {
      li.querySelector('.chk').addEventListener('click', async () => { P.todos = await api.call('todo-toggle', li.dataset.id); R.todo(); });
      li.querySelector('.x').addEventListener('click', async () => { P.todos = await api.call('todo-delete', li.dataset.id); R.todo(); });
    });
    const clr = card.querySelector('#clr'); if (clr) clr.addEventListener('click', async () => { P.todos = await api.call('todo-clear-done'); R.todo(); });
    const inp = card.querySelector('#new');
    inp.addEventListener('keydown', async (e) => { if (e.key === 'Enter' && inp.value.trim()) { P.todos = await api.call('todo-add', inp.value); R.todo(); card.querySelector('#new').focus(); } });
  },
  photos() {
    card.style.padding = '0';
    const list = P.photos || [];
    card.innerHTML = `<div class="photos" id="ph">${list.length ? '' : '<div class="empty">Right-click → <b>&nbsp;Choose photo folder…</b><br/><button class="no-drag" id="pick" style="margin-top:10px">Choose folder</button></div>'}</div>`;
    const pick = card.querySelector('#pick'); if (pick) pick.addEventListener('click', () => api.call('widget-choose-photos'));
    clearInterval(st.photoTimer);
    if (!list.length) return;
    const box = card.querySelector('#ph');
    const show = () => {
      const img = new Image();
      img.onload = () => { box.appendChild(img); requestAnimationFrame(() => img.classList.add('on')); const old = [...box.querySelectorAll('img')].slice(0, -1); setTimeout(() => old.forEach((o) => o.remove()), 1400); };
      img.src = list[st.photoIdx % list.length];
      st.photoIdx++;
    };
    st.photoIdx = Math.floor(Math.random() * list.length);
    show();
    st.photoTimer = setInterval(show, Math.max(4, (P.widget.opts && P.widget.opts.interval) || 12) * 1000);
  },
  battery() {
    const b = st.battery;
    if (!b) { card.innerHTML = '<div class="center muted">No battery found</div>'; return; }
    const p = Math.round(b.level * 100);
    const color = p <= 15 && !b.charging ? 'var(--danger)' : p <= 30 && !b.charging ? '#fbbf24' : 'var(--accent)';
    const eta = b.charging ? (isFinite(b.chargingTime) && b.chargingTime > 0 ? `Full in ${fmtDur(b.chargingTime).replace(/^00:/, '')}` : 'Charging') : (isFinite(b.dischargingTime) ? `${Math.floor(b.dischargingTime / 3600)}h ${Math.floor((b.dischargingTime % 3600) / 60)}m left` : 'On battery');
    card.innerHTML = `<div class="label">Battery</div><div class="batt center"><div class="shell"><div class="fill" style="width:${p}%;background:${color}"></div></div><div><div class="big" style="font-size:32px">${p}%</div><div class="muted">${b.charging ? '⚡ ' : ''}${esc(eta)}</div></div></div>`;
  },
  timer() {
    const t = st.timer, left = t.run ? Math.max(0, (t.end - Date.now()) / 1000) : t.left;
    if (!card.querySelector('.timer')) {
      card.innerHTML = `<div class="label">Timer</div><div class="timer" id="tv"></div>
        <div class="chips">${[1, 5, 10, 15, 25, 45].map((m) => `<button data-m="${m}">${m}m</button>`).join('')}</div>
        <div class="row" style="justify-content:center;margin-top:8px"><button id="go" style="background:var(--accent);color:#04110b;font-weight:700;min-width:80px"></button><button id="rs">Reset</button></div>`;
      card.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { st.timer = { total: b.dataset.m * 60, left: b.dataset.m * 60, run: false, end: 0 }; R.timer(); }));
      card.querySelector('#go').addEventListener('click', () => {
        const x = st.timer;
        if (x.run) { x.left = Math.max(0, (x.end - Date.now()) / 1000); x.run = false; }
        else { if (x.left <= 0) x.left = x.total; x.end = Date.now() + x.left * 1000; x.run = true; }
        R.timer();
      });
      card.querySelector('#rs').addEventListener('click', () => { st.timer = { ...st.timer, left: st.timer.total, run: false }; R.timer(); });
    }
    card.querySelector('#tv').textContent = fmtDur(left);
    card.querySelector('#tv').classList.toggle('run', t.run);
    card.querySelector('#go').textContent = t.run ? 'Pause' : left < t.total && left > 0 ? 'Resume' : 'Start';
    if (t.run && left <= 0) { t.run = false; t.left = 0; api.notify("Time's up", `${fmtDur(t.total)} timer finished`); R.timer(); }
  },
  stats() {
    const s = st.stats;
    // load bars warn when high; the battery bar warns when low
    const bar = (label, v, txt, low) => { const bad = low ? v <= 15 : v >= 90, warn = low ? v <= 30 : v >= 70; return `<div class="stat"><span class="muted">${label}</span><div class="bar"><div style="width:${Math.min(100, v)}%;${bad ? 'background:var(--danger)' : warn ? 'background:#fbbf24' : ''}"></div></div><b>${txt}</b></div>`; };
    if (!s) { card.innerHTML = '<div class="label">PC stats</div><div class="center muted">Measuring…</div>'; return; }
    const ram = (100 * s.memUsed) / s.memTotal;
    const b = st.battery;
    card.innerHTML = `<div class="label">PC stats</div><div class="center">${bar('CPU', s.cpu, s.cpu + '%')}${bar('RAM', ram, Math.round(ram) + '%')}${b ? bar('Battery', b.level * 100, Math.round(b.level * 100) + '%', true) : ''}
      <div class="muted" style="font-size:11px;margin-top:4px">Up ${Math.floor(s.uptime / 3600)}h ${Math.floor((s.uptime % 3600) / 60)}m · ${(s.memUsed / 1073741824).toFixed(1)} / ${(s.memTotal / 1073741824).toFixed(1)} GB</div></div>`;
  },
  async calendar() {
    const m = st.month, y = m.getFullYear(), mo = m.getMonth();
    const first = new Date(y, mo, 1), start = new Date(y, mo, 1 - ((first.getDay() + 6) % 7));
    const end = new Date(start); end.setDate(start.getDate() + 42);
    let events = [];
    try { events = (await api.call('cal-range', { from: start.getTime(), to: end.getTime() })).events; } catch { }
    const has = new Set(events.map((e) => new Date(e.start).toDateString()));
    const today = new Date().toDateString();
    let cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      cells += `<div class="d ${d.getMonth() !== mo ? 'other' : ''} ${d.toDateString() === today ? 'today' : ''} ${has.has(d.toDateString()) ? 'has' : ''}">${d.getDate()}</div>`;
    }
    const now = Date.now();
    const next = events.filter((e) => e.end > now).slice(0, 4);
    card.innerHTML = `<div class="row"><div class="label grow">${esc(m.toLocaleDateString([], { month: 'long', year: 'numeric' }))}</div><button id="pv" style="padding:1px 8px">‹</button><button id="nx" style="padding:1px 8px">›</button></div>
      <div class="cal">${cells}</div>
      <div class="evs">${next.map((e) => `<div class="ev"><i style="background:${esc(e.color || 'var(--accent)')}"></i><div class="grow"><div>${esc(e.title)}</div><div class="when">${e.allDay ? new Date(e.start).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + ' · all day' : new Date(e.start).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</div></div></div>`).join('') || '<div class="muted" style="font-size:12px">No upcoming events</div>'}</div>`;
    card.querySelector('#pv').addEventListener('click', () => { st.month = new Date(y, mo - 1, 1); R.calendar(); });
    card.querySelector('#nx').addEventListener('click', () => { st.month = new Date(y, mo + 1, 1); R.calendar(); });
  },
};


// ---------------------------------------------------------------- Rainmeter-style widgets
R.bigdate = function () {
  const d = new Date(), o = P.widget.opts || {};
  const color = o.color === 'accent' || !o.color ? (o.color === 'accent' ? P.settings.accent : '#ef4444') : o.color;
  const t = timeStr(d);
  document.body.classList.add('bare');
  card.className = 'bd ' + (o.style || 'spaced');
  card.style.setProperty('--c', color);
  if ((o.style || 'spaced') === 'numeral') {
    card.innerHTML = `<div class="bd-num">${String(d.getDate()).padStart(2, '0')}</div><div class="bd-side"><div class="bd-day">${esc(d.toLocaleDateString([], { weekday: 'long' }).toUpperCase())}</div><div class="bd-date">${esc(d.toLocaleDateString([], { month: 'long' }).toUpperCase())} ${d.getFullYear()}</div><div class="bd-time">${esc(t)}</div></div>`;
    return;
  }
  card.innerHTML = `<div class="bd-day">${esc(d.toLocaleDateString([], { weekday: 'long' }).toUpperCase())}</div>
    <div class="bd-date">${String(d.getDate()).padStart(2, '0')} ${esc(d.toLocaleDateString([], { month: 'long' }).toUpperCase())}, ${d.getFullYear()}.</div>
    <div class="bd-time">- ${esc(t.toUpperCase())} -</div>`;
};
R.disks = async function () {
  let disks = [];
  try { disks = await api.call('disks-get'); } catch { }
  const gb = (b) => (b >= 1e12 ? (b / 1e12).toFixed(1) + ' TB' : Math.round(b / 1e9) + ' GB');
  card.innerHTML = `<div class="label">Disks</div><div class="center">${disks.map((x) => { const p = Math.round((100 * x.used) / x.total); return `<div class="stat"><span class="muted">${esc(x.name)}</span><div class="bar"><div style="width:${p}%;${p >= 90 ? 'background:var(--danger)' : p >= 75 ? 'background:#fbbf24' : ''}"></div></div><b>${p}%</b></div><div class="muted" style="font-size:11px;margin:-2px 0 4px 52px">${gb(x.free)} free of ${gb(x.total)}</div>`; }).join('') || '<div class="muted">No drives found</div>'}</div>`;
};
let viz = null;
R.visualizer = function () {
  if (!card.querySelector('canvas')) {
    card.innerHTML = '<canvas id="viz"></canvas><div class="viz-note" id="vizNote">Play some music</div>';
    card.style.padding = '10px 12px';
    startViz();
  }
};
async function startViz() {
  if (viz) return;
  viz = { bins: new Float32Array(48), peaks: new Float32Array(48), analyser: null };
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    stream.getVideoTracks().forEach((t) => t.stop()); // only the sound is used
    if (!stream.getAudioTracks().length) throw new Error('no audio');
    const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 2048; an.smoothingTimeConstant = 0.75; src.connect(an);
    viz.analyser = an; viz.freq = new Uint8Array(an.frequencyBinCount);
  } catch { viz.analyser = null; }
  drawViz();
}
function drawViz() {
  const c = document.getElementById('viz');
  if (!c) { viz = null; return; }
  const W = c.clientWidth * devicePixelRatio, H = c.clientHeight * devicePixelRatio;
  if (c.width !== W) { c.width = W; c.height = H; }
  const g = c.getContext('2d'), n = viz.bins.length, style = (P.widget.opts && P.widget.opts.style) || 'bars';
  let energy = 0;
  if (viz.analyser) {
    viz.analyser.getByteFrequencyData(viz.freq);
    for (let i = 0; i < n; i++) {
      // log-spaced bands so bass doesn't take all the bars
      const a = Math.floor(Math.pow(viz.freq.length * 0.7, i / n)), b = Math.max(a + 1, Math.floor(Math.pow(viz.freq.length * 0.7, (i + 1) / n)));
      let m = 0; for (let k = a; k < b; k++) m = Math.max(m, viz.freq[k]);
      viz.bins[i] = viz.bins[i] * 0.55 + (m / 255) * 0.45; energy += viz.bins[i];
    }
  } else { const t = Date.now() / 900; for (let i = 0; i < n; i++) viz.bins[i] = 0.06 + 0.05 * Math.sin(t + i / 3); }
  document.getElementById('vizNote').style.opacity = energy > 2 ? '0' : '1';
  g.clearRect(0, 0, W, H);
  const accent = P.settings.accent || '#34d399';
  const grad = g.createLinearGradient(0, H, 0, 0); grad.addColorStop(0, accent); grad.addColorStop(1, '#ffffff');
  g.fillStyle = grad; g.strokeStyle = grad; g.shadowColor = accent; g.shadowBlur = 12 * devicePixelRatio;
  const bw = W / n;
  if (style === 'wave') {
    g.lineWidth = 3 * devicePixelRatio; g.beginPath();
    for (let i = 0; i < n; i++) { const x = i * bw + bw / 2, y = H / 2 - (viz.bins[i] * H * 0.45) * (i % 2 ? 1 : -1); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  } else {
    for (let i = 0; i < n; i++) {
      const h = Math.max(3 * devicePixelRatio, viz.bins[i] * H * (style === 'mirror' ? 0.48 : 0.92));
      viz.peaks[i] = Math.max(viz.peaks[i] - 0.008, viz.bins[i]);
      const x = i * bw + bw * 0.18, w = bw * 0.64, r = Math.min(w / 2, 4 * devicePixelRatio);
      const y = style === 'mirror' ? H / 2 - h : H - h, hh = style === 'mirror' ? h * 2 : h;
      g.beginPath(); g.roundRect(x, y, w, hh, r); g.fill();
      if (style === 'bars') { g.fillRect(x, H - viz.peaks[i] * H * 0.92 - 4 * devicePixelRatio, w, 2 * devicePixelRatio); }
    }
  }
  setTimeout(() => requestAnimationFrame(drawViz), 28);
}

const LIVE = { disks: 60000, bigdate: 1000, clock: 1000, worldclock: 15000, timer: 250, battery: 30000, calendar: 60000 };
function render() {
  document.documentElement.style.setProperty('--accent', P.settings.accent || '#34d399');
  document.body.classList.toggle('locked', !!P.widget.locked);
  card.style.padding = '';
  const fn = R[P.type] || R.clock;
  fn();
  clearInterval(tick);
  if (LIVE[P.type]) tick = setInterval(() => (R[P.type] || R.clock)(), LIVE[P.type]);
}

// world clock editing (Right-click → Edit cities…)
const CITY = { delhi: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', bangalore: 'Asia/Kolkata', bengaluru: 'Asia/Kolkata', india: 'Asia/Kolkata', 'new york': 'America/New_York', nyc: 'America/New_York', 'san francisco': 'America/Los_Angeles', sf: 'America/Los_Angeles', seattle: 'America/Los_Angeles', la: 'America/Los_Angeles', london: 'Europe/London', uk: 'Europe/London', dubai: 'Asia/Dubai', singapore: 'Asia/Singapore', tokyo: 'Asia/Tokyo', sydney: 'Australia/Sydney', berlin: 'Europe/Berlin', paris: 'Europe/Paris', toronto: 'America/Toronto', chicago: 'America/Chicago', austin: 'America/Chicago', denver: 'America/Denver', kathmandu: 'Asia/Kathmandu', dhaka: 'Asia/Dhaka', hongkong: 'Asia/Hong_Kong', 'hong kong': 'Asia/Hong_Kong', shanghai: 'Asia/Shanghai', utc: 'UTC' };
function resolveZone(name) {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  if (CITY[n]) return CITY[n];
  const all = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [];
  return all.find((z) => z.toLowerCase() === n) || all.find((z) => z.split('/').pop().replace(/_/g, ' ').toLowerCase() === n) || null;
}
api.on('wg-edit', () => {
  if (P.type !== 'worldclock') return;
  clearInterval(tick);
  const cur = (P.widget.opts.zones || []).map((z) => z.split('/').pop().replace(/_/g, ' ')).join(', ');
  card.innerHTML = `<div class="label">Cities (comma separated)</div><input id="z" value="${esc(cur)}" style="margin:10px 0" /><div class="muted" id="zm" style="font-size:11.5px;flex:1">e.g. Delhi, London, New York, Tokyo, Europe/Berlin</div><div class="row"><button id="ok" style="background:var(--accent);color:#04110b;font-weight:700">Save</button><button id="cancel">Cancel</button></div>`;
  const z = card.querySelector('#z'); z.focus();
  const save = () => {
    const parts = z.value.split(',').map((x) => x.trim()).filter(Boolean);
    const zones = parts.map(resolveZone);
    const bad = parts.filter((_, i) => !zones[i]);
    if (bad.length) { card.querySelector('#zm').textContent = `Couldn't find: ${bad.join(', ')}. Try a nearby big city or a name like Asia/Kolkata.`; return; }
    api.call('widget-opts', { zones });
  };
  card.querySelector('#ok').addEventListener('click', save);
  z.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') render(); });
  card.querySelector('#cancel').addEventListener('click', render);
});

api.on('wg-init', (p) => { P = p; render(); });
api.on('wg-weather', (w) => { if (!P) return; P.weather = w; if (P.type === 'weather') render(); });
api.on('wg-todos', (t) => { if (!P) return; P.todos = t; if (P.type === 'todo' && document.activeElement?.id !== 'new') R.todo(); });
api.on('wg-stats', (s) => { st.stats = s; if (P && P.type === 'stats') R.stats(); });
api.on('wg-calendar', () => { if (P && P.type === 'calendar') R.calendar(); });

NIGlass.attach(document.getElementById('wall'));
(async () => {
  try {
    const b = await navigator.getBattery();
    const upd = () => {
      st.battery = { level: b.level, charging: b.charging, chargingTime: b.chargingTime, dischargingTime: b.dischargingTime };
      if (P && (P.type === 'battery' || P.type === 'stats')) R[P.type]();
    };
    upd(); ['levelchange', 'chargingchange', 'chargingtimechange', 'dischargingtimechange'].forEach((ev) => b.addEventListener(ev, upd));
  } catch { }
})();
