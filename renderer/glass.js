/* Notcher — shared glass helper.
   NIGlass.attach(el): fills `el` with the part of the Windows wallpaper that sits behind it (CSS blurs it).
   NIGlass.palette(): colours for the aurora — from album art when given, else from the time of day. */
(function () {
  const api = window.island;
  let data = null;
  const els = new Set();

  async function load() {
    try { data = await api.call('glass-wall'); } catch { data = null; }
    paint(true);
  }
  function paint(force) {
    if (!data) return;
    for (const el of els) {
      if (!el.isConnected) { els.delete(el); continue; }
      const r = el.getBoundingClientRect();
      const sx = Math.round(window.screenX + r.left - data.screen.x), sy = Math.round(window.screenY + r.top - data.screen.y);
      const key = `${sx},${sy},${data.url ? data.url.length : data.color}`;
      if (!force && el._k === key) continue;
      el._k = key;
      if (data.url) {
        el.style.backgroundImage = `url("${data.url}")`;
        el.style.backgroundSize = `${data.screen.width}px ${data.screen.height}px`;
        el.style.backgroundPosition = `${-sx}px ${-sy}px`;
        el.classList.add('has-wall');
      } else {
        el.style.backgroundImage = '';
        el.style.backgroundColor = data.color || '';
        el.classList.toggle('has-wall', !!data.color);
      }
    }
  }
  // follow the window when it moves (e.g. a widget being dragged)
  let lx = null, ly = null;
  setInterval(() => { if (window.screenX !== lx || window.screenY !== ly) { lx = window.screenX; ly = window.screenY; paint(); } }, 100);
  window.addEventListener('resize', () => paint(true));
  api.on('glass-wall-changed', load);

  // ---------------------------------------------------------------- aurora palettes
  const TIME = [
    { h: 5, c: ['#ff9a8b', '#ff6a88', '#7c5cff'] },   // dawn
    { h: 9, c: ['#38bdf8', '#34d399', '#818cf8'] },   // morning
    { h: 15, c: ['#f59e0b', '#ec4899', '#6366f1'] },  // afternoon glow
    { h: 18, c: ['#f97316', '#db2777', '#4f46e5'] },  // sunset
    { h: 21, c: ['#4338ca', '#7c3aed', '#0ea5e9'] },  // night
  ];
  function timePalette(d = new Date()) {
    const h = d.getHours();
    let p = TIME[TIME.length - 1];
    for (const t of TIME) if (h >= t.h) p = t;
    if (h < 5) p = TIME[TIME.length - 1];
    return p.c;
  }
  // three vivid colours from an image (album art)
  function fromImage(url) {
    return new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = 24; c.height = 24;
          const g = c.getContext('2d'); g.drawImage(img, 0, 0, 24, 24);
          const px = g.getImageData(0, 0, 24, 24).data;
          const buckets = new Map();
          for (let i = 0; i < px.length; i += 4) {
            const [r, gg, b] = [px[i], px[i + 1], px[i + 2]];
            const max = Math.max(r, gg, b), min = Math.min(r, gg, b);
            const sat = max ? (max - min) / max : 0, lum = max / 255;
            if (lum < 0.18 || lum > 0.97) continue;
            const key = `${r >> 5},${gg >> 5},${b >> 5}`;
            const e = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0, score: 0 };
            e.r += r; e.g += gg; e.b += b; e.n++; e.score += 0.4 + sat * lum;
            buckets.set(key, e);
          }
          const top = [...buckets.values()].sort((a, b) => b.score - a.score).slice(0, 3)
            .map((e) => `rgb(${Math.round(e.r / e.n)}, ${Math.round(e.g / e.n)}, ${Math.round(e.b / e.n)})`);
          resolve(top.length >= 2 ? [top[0], top[1], top[2] || top[0]] : null);
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  window.NIGlass = {
    attach(el) { els.add(el); if (!data) load(); else paint(true); },
    refresh: () => paint(true),
    timePalette,
    fromImage,
    setAurora(target, colors) {
      const c = colors || timePalette();
      target.style.setProperty('--a1', c[0]); target.style.setProperty('--a2', c[1]); target.style.setProperty('--a3', c[2]);
    },
  };
})();
