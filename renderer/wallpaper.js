/* Notcher — live wallpaper surface */
const v = document.getElementById('v');
const img = document.getElementById('i');
let paused = false, kind = null;

window.island.on('wp-media', (m) => {
  if (!m) { v.removeAttribute('src'); img.removeAttribute('src'); v.classList.remove('on'); img.classList.remove('on'); return; }
  kind = m.kind;
  const el = m.kind === 'video' ? v : img;
  (m.kind === 'video' ? img : v).classList.remove('on');
  el.style.objectFit = ['cover', 'contain', 'fill'].includes(m.fit) ? m.fit : 'cover';
  if (m.kind === 'video') {
    v.muted = m.muted; v.volume = Math.max(0, Math.min(1, m.volume ?? 0.3));
    if (v.getAttribute('src') !== m.url) { v.src = m.url; v.oncanplay = () => { v.classList.add('on'); if (!paused) v.play().catch(() => {}); }; }
    else if (!paused) v.play().catch(() => {});
  } else {
    img.onload = () => img.classList.add('on');
    img.src = m.url;
  }
});
window.island.on('wp-pause', (p) => {
  paused = !!p;
  if (kind === 'video') { if (paused) v.pause(); else v.play().catch(() => {}); }
  img.style.visibility = paused ? 'hidden' : 'visible'; // stops GIF animation cost while paused
});
