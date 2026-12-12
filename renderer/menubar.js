/* Notcher — macOS-style menu bar */
const api = window.island;
const $ = (s) => document.querySelector(s);
const svg = (p, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  logo: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
  wifioff: '<path d="M2 2l20 20M8.5 16a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4-2.5M2 9a15 15 0 0 1 4.2-2.7M22 9a15 15 0 0 0-9.5-3.9"/>',
  bt: '<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
  vol: '<path d="M11 5L6 9H2v6h4l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  volx: '<path d="M11 5L6 9H2v6h4l5 4z" fill="currentColor"/><path d="M22 9l-6 6M16 9l6 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  control: '<rect x="3" y="4" width="18" height="7" rx="3.5"/><circle cx="7.5" cy="7.5" r="2" fill="currentColor"/><rect x="3" y="13" width="18" height="7" rx="3.5"/><circle cx="16.5" cy="16.5" r="2" fill="currentColor"/>',
};
$('#logo').innerHTML = svg(I.logo, true);
$('#search').innerHTML = svg(I.search);
$('#control').innerHTML = svg(I.control);
$('#bt').innerHTML = svg(I.bt);

const menu = (which) => (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.classList.add('open');
  setTimeout(() => e.currentTarget.classList.remove('open'), 150);
  api.emit('mb-menu', { which, x: r.left });
};
$('#logo').addEventListener('click', menu('system'));
$('#app').addEventListener('click', menu('app'));
$('#window').addEventListener('click', menu('window'));
$('#wifi').addEventListener('click', menu('wifi'));
$('#bt').addEventListener('click', menu('bt'));
$('#sound').addEventListener('click', menu('sound'));
$('#search').addEventListener('click', () => api.emit('mb-action', 'search'));
$('#control').addEventListener('click', () => api.emit('mb-action', 'control'));
$('#clock').addEventListener('click', () => api.emit('mb-action', 'clock'));
$('#media').addEventListener('click', () => api.emit('mb-action', 'media'));

let use24h = false, battery = null, media = {};
function tick() {
  const d = new Date();
  const day = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  const t = d.toLocaleTimeString([], { hour: use24h ? '2-digit' : 'numeric', minute: '2-digit', hour12: !use24h });
  $('#clock').textContent = `${day}  ${t}`;
}
function renderBattery() {
  const b = $('#batt');
  if (!battery) { b.style.display = 'none'; return; }
  b.style.display = '';
  const p = Math.round(battery.level * 100);
  const color = p <= 15 && !battery.charging ? '#f87171' : battery.charging ? 'var(--accent)' : 'currentColor';
  b.innerHTML = `${p}% <svg viewBox="0 0 28 14" style="width:24px;height:12px"><rect x="0.5" y="0.5" width="23" height="13" rx="3.5" fill="none" stroke="currentColor" opacity="0.6"/><rect x="2.5" y="2.5" width="${Math.max(1, 19 * battery.level)}" height="9" rx="2" fill="${color}"/><rect x="25" y="4.5" width="2" height="5" rx="1" fill="currentColor" opacity="0.6"/>${battery.charging ? '<path d="M13 2l-4 6h3l-1 4 4-6h-3z" fill="#000"/>' : ''}</svg>`;
}
function renderMedia() {
  const el = $('#media');
  const on = media.active && media.title && media.status === 'Playing';
  el.classList.toggle('hidden', !on);
  el.style.display = on ? '' : 'none';
  if (on) el.innerHTML = `<span class="eq"><i></i><i></i><i></i></span><span></span>`, el.querySelector('span:last-child').textContent = media.title;
}

api.on('mb-fg', (fg) => { $('#app').textContent = fg.name || 'Desktop'; $('#app').title = fg.path || ''; });
api.on('mb-radios', (r) => {
  $('#wifi').innerHTML = svg(r.wifi === false ? I.wifioff : I.wifi);
  $('#wifi').classList.toggle('off', r.wifi === false);
  $('#bt').classList.toggle('off', r.bt === false);
  $('#bt').style.display = r.bt == null ? 'none' : '';
});
api.on('audio', (a) => { $('#sound').innerHTML = svg(a.muted ? I.volx : I.vol); $('#sound').title = a.volume != null ? `Volume ${Math.round(a.volume * 100)}%` : 'Sound'; });
api.on('media', (m) => { media = { ...media, ...m }; renderMedia(); });
api.on('mb-style', (s) => {
  use24h = !!s.use24h;
  document.documentElement.style.setProperty('--accent', s.accent || '#34d399');
  document.body.classList.toggle('no-island', !s.islandTop);
  tick();
});
$('#wifi').innerHTML = svg(I.wifi);
$('#sound').innerHTML = svg(I.vol);

NIGlass.attach(document.getElementById('wall'));
(async () => {
  try {
    const b = await navigator.getBattery();
    const upd = () => { battery = { level: b.level, charging: b.charging }; renderBattery(); };
    upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd);
  } catch { }
  tick(); setInterval(tick, 5000);
})();
