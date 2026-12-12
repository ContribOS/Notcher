// Glass backdrop service.
// Windows can't blur what's behind an app window live, so desktop-level glass (widgets, Dock, menu bar,
// chat drawer) is drawn from the actual Windows wallpaper: we load it once, fit it to each screen the way
// Windows does, and every glass window shows the part of it that sits behind it, blurred.
// The island and drawers also have their own colourful "aurora" behind frosted cards (in the renderer).
const { BrowserWindow, ipcMain, nativeImage, screen } = require('electron');
const fs = require('fs');
const path = require('path');

module.exports = function glass(ctx) {
  let info = { path: '', style: '10', color: '', mtime: 0 };
  const cache = new Map(); // key -> dataURL

  const S = () => ctx.settings.glass || {};

  function sourcePath() {
    if (S().image && fs.existsSync(S().image)) return S().image;                      // user-chosen backdrop
    const wp = ctx.settings.wallpaper || {};
    if (wp.enabled && wp.file && /\.(png|jpe?g|webp|gif|bmp)$/i.test(wp.file) && fs.existsSync(wp.file)) return wp.file; // live wallpaper image
    return info.path && fs.existsSync(info.path) ? info.path : '';
  }

  function fitted(file, d) {
    const key = `${file}|${info.mtime}|${d.bounds.width}x${d.bounds.height}|${info.style}`;
    if (cache.has(key)) return cache.get(key);
    let img;
    try { img = nativeImage.createFromBuffer(fs.readFileSync(file)); } catch { return null; }
    if (!img || img.isEmpty()) return null;
    const { width: iw, height: ih } = img.getSize();
    const ar = d.bounds.width / d.bounds.height;
    const style = String(info.style);
    let out = img;
    if (style !== '2') {
      // Fill (10), and a close approximation for Fit/Center/Tile/Span: crop the centre to the screen's shape
      let cw = iw, ch = Math.round(iw / ar);
      if (ch > ih) { ch = ih; cw = Math.round(ih * ar); }
      out = img.crop({ x: Math.round((iw - cw) / 2), y: Math.round((ih - ch) / 2), width: cw, height: ch });
    }
    // small is fine: it's going to be blurred heavily
    out = out.resize({ width: 960, height: Math.round(960 / ar), quality: 'good' });
    const url = 'data:image/jpeg;base64,' + out.toJPEG(82).toString('base64');
    cache.clear();
    cache.set(key, url);
    return url;
  }

  function colorFallback() {
    const m = /^(\d+)\s+(\d+)\s+(\d+)$/.exec(String(info.color || '').trim());
    return m ? `rgb(${m[1]}, ${m[2]}, ${m[3]})` : null;
  }

  function forWindow(w) {
    const d = w ? screen.getDisplayMatching(w.getBounds()) : screen.getPrimaryDisplay();
    const file = sourcePath();
    const url = file ? fitted(file, d) : null;
    return { url, color: url ? null : colorFallback(), screen: d.bounds };
  }

  function broadcast() {
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('glass-wall-changed');
  }

  ctx.onHelper('wallinfo', (m) => {
    const changed = m.path !== info.path || m.mtime !== info.mtime || m.style !== info.style || m.color !== info.color;
    info = { path: m.path || '', style: m.style || '10', color: m.color || '', mtime: m.mtime || 0 };
    if (changed) broadcast();
  });
  ctx.onHelper('$ready', () => ctx.helperCmd('wallinfo'));
  const poll = setInterval(() => ctx.helperCmd('wallinfo'), 60000); // notice wallpaper changes

  ipcMain.handle('glass-wall', (e) => forWindow(BrowserWindow.fromWebContents(e.sender)));
  ipcMain.handle('glass-choose', async () => {
    const { dialog } = require('electron');
    const r = await dialog.showOpenDialog({ title: 'Choose a backdrop image for the glass', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }] });
    if (r.canceled || !r.filePaths[0]) return S();
    ctx.data.settings.glass = { ...S(), image: r.filePaths[0] };
    ctx.save(); cache.clear(); broadcast();
    return ctx.data.settings.glass;
  });
  ipcMain.handle('glass-reset', () => { ctx.data.settings.glass = { ...S(), image: '' }; ctx.save(); cache.clear(); broadcast(); ctx.helperCmd('wallinfo'); return ctx.data.settings.glass; });

  return {
    onSettings(s, prev) { if (prev && JSON.stringify(s.wallpaper) !== JSON.stringify(prev.wallpaper)) { cache.clear(); broadcast(); } },
    dispose() { clearInterval(poll); },
  };
};
