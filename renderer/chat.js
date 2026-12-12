/* Notcher — stream chat drawer */
const api = window.island;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = $('#list');
let status = null;

function line(m) {
  const color = /^#[0-9a-f]{3,6}$/i.test(m.color) ? m.color : '#34d399';
  const badge = m.owner ? '<span class="badge">HOST</span>' : m.mod ? '<span class="badge">MOD</span>' : '';
  const d = document.createElement('div');
  d.className = 'm';
  d.innerHTML = `<span class="s ${m.src}"></span>${badge}<span class="u" style="color:${color}">${esc(m.user)}</span>${esc(m.text)}`;
  return d;
}
const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 60;
function add(m) {
  const stick = nearBottom();
  const empty = list.querySelector('.empty'); if (empty) empty.remove();
  list.appendChild(line(m));
  while (list.children.length > 300) list.firstChild.remove();
  if (stick) list.scrollTop = list.scrollHeight; else $('#more').style.display = 'block';
}
list.addEventListener('scroll', () => { if (nearBottom()) $('#more').style.display = 'none'; });
$('#more').addEventListener('click', () => { list.scrollTop = list.scrollHeight; });
$('#close').addEventListener('click', () => api.emit('chat-drawer', false));
$('#clear').addEventListener('click', () => api.emit('chat-clear'));

const fmt = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
function renderStatus() {
  if (!status) return;
  $('#dTw').classList.toggle('on', status.twitch.state === 'live');
  $('#dYt').classList.toggle('on', status.youtube.state === 'live');
  const o = status.obs;
  const since = o.streaming ? o.streamSince : o.recording ? o.recSince : 0;
  $('#rec').textContent = since ? `● ${o.streaming ? 'LIVE' : 'REC'} ${fmt((Date.now() - since) / 1000)}` : '';
}
api.on('chat-message', add);
api.on('chat-cleared', () => { list.innerHTML = ''; });
api.on('stream-status', (s) => { status = s; renderStatus(); });
setInterval(renderStatus, 1000);
NIGlass.attach(document.getElementById('wall'));
(async () => {
  (await api.call('chat-history')).forEach(add);
  status = await api.call('stream-status');
  renderStatus();
})();
