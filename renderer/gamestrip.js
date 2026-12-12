/* Notcher — game strip (FPS, CPU, GPU, RAM, temperatures, network, clock) */
const $ = (s) => document.querySelector(s);
let use24h = false;
const lvl = (el, v, warn, bad) => { el.classList.toggle('warn', v >= warn && v < bad); el.classList.toggle('bad', v >= bad); };
const bar = (id, v) => { const el = $(id); el.style.width = `${Math.max(2, Math.min(100, v || 0))}%`; lvl(el, v, 75, 92); };
const rate = (b) => { if (b == null) return ''; const bits = b * 8; return bits >= 1e6 ? (bits / 1e6).toFixed(bits >= 1e7 ? 0 : 1) + ' Mbps' : Math.round(bits / 1e3) + ' Kbps'; };
function tick() { const d = new Date(); $('#clock').textContent = d.toLocaleTimeString([], { hour: use24h ? '2-digit' : 'numeric', minute: '2-digit', hour12: !use24h }).replace(/\s?[AP]M$/i, ''); }
window.island.on('gstyle', (s) => { document.body.classList.toggle('notch', !!s.notch);
  $('#gap').classList.toggle('hidden', !s.gap); $('#gap').style.width = (s.gap || 0) + 'px'; if (s.accent) document.documentElement.style.setProperty('--accent', s.accent); });
window.island.on('gstats', (s) => {
  use24h = !!s.use24h;
  $('#fpsBox').classList.toggle('hidden', s.fps == null);
  if (s.fps != null) $('#fps').textContent = s.fps;
  $('#cpu').textContent = s.cpu != null ? `${s.cpu}%` : '–'; bar('#cpuBar', s.cpu);
  $('#cpuT').classList.toggle('hidden', s.cpuTemp == null); if (s.cpuTemp != null) { $('#cpuT').textContent = `${s.cpuTemp}°`; lvl($('#cpuT'), s.cpuTemp, 85, 95); }
  $('#gpuBox').classList.toggle('hidden', s.gpu == null && s.gpuTemp == null);
  $('#gpu').textContent = s.gpu != null ? `${s.gpu}%` : '–'; bar('#gpuBar', s.gpu);
  $('#gpuT').classList.toggle('hidden', s.gpuTemp == null); if (s.gpuTemp != null) { $('#gpuT').textContent = `${s.gpuTemp}°`; lvl($('#gpuT'), s.gpuTemp, 80, 88); }
  $('#ram').textContent = s.ram != null ? `${s.ram}%` : '–'; bar('#ramBar', s.ram);
  $('#netBox').classList.toggle('hidden', s.down == null); if (s.down != null) $('#down').textContent = rate(s.down);
  tick();
});
tick(); setInterval(tick, 10000);
