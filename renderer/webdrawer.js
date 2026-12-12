/* Notcher — web drawer chrome (tabs + navigation). The sites themselves are separate sandboxed views. */
const api = window.island;
const $ = (s) => document.querySelector(s);
const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
$('#back').innerHTML = svg('<path d="M15 18l-6-6 6-6"/>');
$('#fwd').innerHTML = svg('<path d="M9 18l6-6-6-6"/>');
$('#reload').innerHTML = svg('<path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/>');
$('#ext').innerHTML = svg('<path d="M14 3h7v7M21 3l-9 9M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>');
$('#close').innerHTML = svg('<path d="M18 6L6 18M6 6l12 12"/>');
$('#back').addEventListener('click', () => api.emit('web-nav', 'back'));
$('#fwd').addEventListener('click', () => api.emit('web-nav', 'forward'));
$('#reload').addEventListener('click', () => api.emit('web-nav', 'reload'));
$('#ext').addEventListener('click', () => api.emit('web-nav', 'external'));
$('#close').addEventListener('click', () => api.emit('web-hide'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.emit('web-hide'); });

api.on('web-state', (s) => {
  const box = $('#sites');
  box.innerHTML = '';
  for (const site of s.sites) {
    const b = document.createElement('button');
    b.className = 'site' + (site.id === s.current ? ' on' : '');
    b.title = site.url;
    b.innerHTML = (site.icon ? `<img src="${site.icon}" alt="">` : '') + '<span></span>';
    b.querySelector('span').textContent = site.name;
    b.addEventListener('click', () => api.emit('web-open', site.id));
    box.appendChild(b);
  }
  $('#empty').style.display = s.sites.length ? 'none' : 'grid';
  $('#title').textContent = s.title || '';
  $('#back').disabled = !s.canBack;
  $('#fwd').disabled = !s.canForward;
  $('#spin').classList.toggle('on', !!s.loading);
});

NIGlass.setAurora(document.documentElement, NIGlass.timePalette());
