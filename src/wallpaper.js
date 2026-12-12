// Live video wallpapers: a looping video (or GIF/image) drawn behind the desktop icons on every monitor.
// Pauses while a fullscreen app is in front and, optionally, on battery. Off by default.
const { BrowserWindow, ipcMain, screen, dialog, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const VIDEO = ['mp4', 'webm', 'm4v', 'mov', 'ogv'];
const IMAGE = ['gif', 'png', 'jpg', 'jpeg', 'webp', 'avif'];

module.exports = function wallpaper(ctx) {
  const wins = new Map();   // displayId -> BrowserWindow
  let fullscreen = false;
  let lastResult = '';

  const S = () => ctx.settings.wallpaper;
  const hwndOf = (w) => { const b = w.getNativeWindowHandle(); return (b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0))).toString(); };

  function media() {
    const f = S().file;
    if (!f || !fs.existsSync(f)) return null;
    const ext = path.extname(f).slice(1).toLowerCase();
    return { url: pathToFileURL(f).href, kind: VIDEO.includes(ext) ? 'video' : 'image', fit: S().fit || 'cover', muted: S().muted !== false, volume: S().volume ?? 0.3 };
  }

  const shouldPause = () => (S().pauseFullscreen !== false && fullscreen) || (S().pauseOnBattery !== false && powerMonitor.isOnBatteryPower());

  function attach(w, d) {
    // physical-pixel rectangle of the display, which is what Windows' desktop window uses
    const r = process.platform === 'win32' ? screen.dipToScreenRect(null, d.bounds) : d.bounds;
    ctx.helperCmd(`wpattach ${hwndOf(w)} ${r.x} ${r.y} ${r.width} ${r.height}`);
  }

  function createFor(d) {
    const w = new BrowserWindow({
      ...d.bounds, frame: false, resizable: false, movable: false, skipTaskbar: true, focusable: false, show: false,
      hasShadow: false, backgroundColor: '#000000', enableLargerThanScreen: true,
      webPreferences: { preload: path.join(ctx.root, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    w.setIgnoreMouseEvents(true);
    w.loadFile(path.join(ctx.root, 'renderer', 'wallpaper.html'));
    w.webContents.on('did-finish-load', () => {
      w.webContents.send('wp-media', media());
      w.webContents.send('wp-pause', shouldPause());
      w.showInactive();
      setTimeout(() => attach(w, d), 150);
    });
    wins.set(d.id, w);
  }

  function destroyAll() {
    for (const w of wins.values()) {
      if (w.isDestroyed()) continue;
      ctx.helperCmd(`wpdetach ${hwndOf(w)}`);
      w.destroy();
    }
    wins.clear();
  }

  function apply() {
    destroyAll();
    if (!S().enabled || !media()) return;
    const displays = S().allDisplays === false ? [screen.getPrimaryDisplay()] : screen.getAllDisplays();
    displays.forEach(createFor);
  }

  function updatePause() { for (const w of wins.values()) if (!w.isDestroyed()) w.webContents.send('wp-pause', shouldPause()); }

  ctx.onHelper('fullscreen', (m) => { fullscreen = m.pid > 0; updatePause(); });
  ctx.onHelper('wallpaper', (m) => {
    lastResult = m.result;
    if (m.result && m.result.startsWith('no-')) ctx.send('wallpaper-error', "Windows didn't let the video go behind the desktop icons. Try signing out and back in, then turn it on again.");
  });
  powerMonitor.on('on-battery', updatePause);
  powerMonitor.on('on-ac', updatePause);
  ctx.onHelper('$ready', () => { if (S().enabled) apply(); });

  let reTimer = null;
  const reapply = () => { clearTimeout(reTimer); reTimer = setTimeout(() => { if (S().enabled) apply(); }, 800); };
  screen.on('display-added', reapply);
  screen.on('display-removed', reapply);
  screen.on('display-metrics-changed', reapply);

  function save(patch) {
    ctx.data.settings.wallpaper = { ...S(), ...patch };
    ctx.save();
    ctx.send('settings', ctx.settings);
  }

  ipcMain.handle('wallpaper-browse', async () => {
    const r = await dialog.showOpenDialog({
      title: 'Choose a live wallpaper', properties: ['openFile'],
      filters: [{ name: 'Videos and animated images', extensions: [...VIDEO, ...IMAGE] }],
    });
    if (r.canceled || !r.filePaths[0]) return S();
    save({ file: r.filePaths[0], enabled: true });
    apply();
    return S();
  });
  ipcMain.handle('wallpaper-set', (_e, patch) => {
    const prev = { ...S() };
    save(patch);
    if (patch.enabled !== undefined || patch.file !== undefined || patch.allDisplays !== undefined) apply();
    else if (patch.fit !== undefined || patch.muted !== undefined || patch.volume !== undefined) for (const w of wins.values()) w.webContents.send('wp-media', media());
    else updatePause();
    return { ...S(), prev };
  });
  ipcMain.handle('wallpaper-status', () => ({ ...S(), running: wins.size > 0, result: lastResult, exists: !!media() }));

  // Not on helper-ready only: on non-Windows dev machines there is no helper
  setTimeout(() => { if (S().enabled && !wins.size) apply(); }, 2500);

  return { dispose: destroyAll };
};
