// Taskbar replacement (optional, off by default). Three styles:
//  - notch: an animated notch hanging from the bottom edge
//  - full:  a classic edge-to-edge bar
//  - dock:  a macOS-style Dock (glass, big magnifying icons, running dots, Downloads stack, Recycle Bin,
//           auto-hide, bottom / left / right)
// The real taskbar is restored when this is turned off, on quit, and if Notcher crashes
// (the helper restores it as soon as its parent process goes away). Ctrl+Alt+T toggles it.
const { BrowserWindow, ipcMain, screen, Menu, shell, app, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const EDGE = { left: 0, top: 1, right: 2, bottom: 3 };

module.exports = function taskbar(ctx) {
  let bar = null;
  let windows = [];
  let pollTimer = null, binTimer = null, revealTimer = null, hideTimer = null, peekTimer = null;
  let fullscreen = false;
  let tall = false, revealed = false;

  const S = () => ctx.settings.taskbar;
  const style = () => (['notch', 'full', 'dock'].includes(S().style) ? S().style : 'notch');
  const position = () => (style() === 'dock' && ['left', 'right'].includes(S().position) ? S().position : 'bottom');
  // autohide: false = always shown, true = always hidden until the mouse reaches the edge,
  // 'smart' = shown on the desktop, slides away while an app is in use (pull it back at the edge)
  const autohide = () => style() === 'dock' && !!S().autohide;
  const smart = () => S().autohide === 'smart';
  const appInUse = () => windows.some((w) => w.active && !w.min);
  const reserve = () => (style() === 'full' ? 48 : style() === 'notch' ? 52 : 80); // screen space kept free for the bar

  function hwndOf(w) {
    const b = w.getNativeWindowHandle();
    return (b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0))).toString();
  }

  // window is larger than the bar (room for magnified icons, labels, the Downloads stack); outside the bar it's click-through
  function bounds() {
    const d = screen.getPrimaryDisplay().bounds;
    const pos = position();
    if (pos === 'left' || pos === 'right') {
      const w = tall ? 520 : 190;
      return { x: pos === 'left' ? d.x : d.x + d.width - w, y: d.y, width: w, height: d.height };
    }
    const h = tall ? 520 : style() === 'dock' ? 180 : 110;
    return { x: d.x, y: d.y + d.height - h, width: d.width, height: h };
  }

  function place() {
    if (!bar) return;
    bar.setBounds(bounds());
    const d = screen.getPrimaryDisplay();
    if (autohide()) ctx.helperCmd('appbar-off ' + hwndOf(bar));
    else ctx.helperCmd(`appbar ${hwndOf(bar)} ${Math.round(reserve() * d.scaleFactor)} ${EDGE[position()]}`);
  }

  function create() {
    if (bar) return;
    bar = new BrowserWindow({
      ...bounds(), frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
      fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, focusable: false, show: false, hasShadow: false,
      transparent: true, backgroundColor: '#00000000',
      webPreferences: { preload: path.join(ctx.root, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    });
    bar.setAlwaysOnTop(true, 'pop-up-menu');
    bar.loadFile(path.join(ctx.root, 'renderer', 'taskbar.html'));
    bar.setIgnoreMouseEvents(true, { forward: true });
    bar.webContents.on('did-finish-load', () => { sendStyle(); pollBin(); });
    bar.once('ready-to-show', () => { place(); if (!fullscreen) bar.showInactive(); });
    bar.on('closed', () => { bar = null; });
  }

  function enable() {
    ctx.helperCmd('taskbar hide');
    create();
    clearInterval(pollTimer);
    pollTimer = setInterval(() => ctx.helperCmd('windows'), 1000);
    ctx.helperCmd('windows');
    clearInterval(binTimer);
    binTimer = setInterval(pollBin, 15000);
    setupAutohide();
  }

  function disable() {
    clearInterval(pollTimer); clearInterval(binTimer); clearInterval(revealTimer);
    clearTimeout(peekTimer);
    if (bar) { ctx.helperCmd('appbar-off ' + hwndOf(bar)); bar.destroy(); bar = null; }
    ctx.helperCmd('taskbar show');
  }

  function apply() { if (S().enabled) enable(); else disable(); }

  function setEnabled(on) {
    ctx.data.settings.taskbar = { ...S(), enabled: !!on };
    ctx.save();
    ctx.send('settings', ctx.settings);
    apply();
  }

  // ---------------------------------------------------------------- auto-hide (dock): reveal when the mouse reaches the edge
  function setupAutohide() {
    clearInterval(revealTimer);
    revealed = false;
    if (!autohide()) { if (bar) bar.webContents.send('tb-reveal', true); return; }
    if (bar) bar.webContents.send('tb-reveal', false); // start hidden; the mouse at the edge brings it back
    revealTimer = setInterval(() => {
      if (!bar) return;
      const p = screen.getCursorScreenPoint(), d = screen.getPrimaryDisplay().bounds, pos = position();
      const atEdge = pos === 'bottom' ? p.y >= d.y + d.height - 3 : pos === 'left' ? p.x <= d.x + 2 : p.x >= d.x + d.width - 3;
      const near = pos === 'bottom' ? p.y >= d.y + d.height - 95 : pos === 'left' ? p.x <= d.x + 95 : p.x >= d.x + d.width - 95;
      const inSpan = pos === 'bottom' ? p.x >= d.x && p.x <= d.x + d.width : p.y >= d.y && p.y <= d.y + d.height;
      const want = (inSpan && (revealed ? near || tall : atEdge)) || (smart() && !appInUse() && !fullscreen);
      if (want !== revealed) { revealed = want; bar.webContents.send('tb-reveal', want); }
    }, 80);
  }

  // ---------------------------------------------------------------- data from helper
  ctx.onHelper('windows', (msg) => {
    windows = (msg.list || []).filter((w) => w.title && w.path !== process.execPath);
    if (bar) bar.webContents.send('tb-windows', windows);
  });
  ctx.onHelper('fullscreen', (msg) => {
    fullscreen = msg.pid > 0;
    if (!bar) return;
    // slide out of the way of fullscreen apps, slide back afterwards
    bar.webContents.send('tb-hide', fullscreen);
    clearTimeout(hideTimer);
    if (fullscreen) hideTimer = setTimeout(() => bar && fullscreen && bar.hide(), 350);
    else bar.showInactive();
  });
  // real app icons from the shell (large, works for Store apps too)
  const wIcons = new Map(), wPending = new Map(); let wSeq = 0;
  ctx.onHelper('icon', (m) => { const r = wPending.get(String(m.id)); if (r) { wPending.delete(String(m.id)); r(m.data || null); } });
  ipcMain.handle('tb-wicon', (_e, target) => {
    if (process.platform !== 'win32') return null;
    if (!target || typeof target !== 'string' || target.length > 600 || /[|\r\n]/.test(target)) return null;
    if (wIcons.has(target)) return wIcons.get(target);
    const id = String(++wSeq);
    const p = new Promise((res) => { wPending.set(id, res); setTimeout(() => { if (wPending.has(id)) { wPending.delete(id); res(null); } }, 5000); })
      .then((d) => { wIcons.set(target, d); return d; });
    wIcons.set(target, p);
    ctx.helperCmd(`icon ${id}|${target}`);
    return p;
  });
  ctx.onHelper('bin', (m) => { if (bar) bar.webContents.send('tb-bin', Number(m.items) || 0); });
  function pollBin() { if (style() === 'dock') ctx.helperCmd('bin'); }

  function sendStyle() {
    if (!bar) return;
    bar.webContents.send('tb-style', {
      style: style(), magnify: S().magnify !== false, accent: ctx.settings.accent,
      position: position(), autohide: autohide(), menubar: !!(ctx.settings.menubar && ctx.settings.menubar.enabled),
    });
  }
  ipcMain.on('tb-mouse', (_e, over) => { if (bar) bar.setIgnoreMouseEvents(!over, { forward: true }); });
  ipcMain.on('tb-size', (_e, size) => { tall = size === 'tall'; if (bar) bar.setBounds(bounds()); });
  ctx.onHelper('$ready', () => { if (S().enabled) enable(); });
  ctx.onHelper('audio', (a) => { if (bar) bar.webContents.send('audio', a); });

  // ---------------------------------------------------------------- actions from the bar
  const KEYS = { start: '5B', search: '5B,53', quick: '5B,41', notifications: '5B,4E', desktop: '5B,44', taskview: '5B,09' };
  ipcMain.on('tb-key', (_e, k) => { if (KEYS[k]) ctx.helperCmd('keys ' + KEYS[k]); });
  ipcMain.on('tb-activate', (_e, hwnd) => ctx.helperCmd('activate ' + String(hwnd).replace(/\D/g, '')));
  ipcMain.on('tb-minimize', (_e, hwnd) => ctx.helperCmd('minimize ' + String(hwnd).replace(/\D/g, '')));
  ipcMain.on('tb-launch', (_e, id) => ctx.modules.pinned && ctx.modules.pinned.launch(id));
  ipcMain.handle('tb-icon', (_e, p) => (ctx.modules.pinned ? ctx.modules.pinned.icon(p, style() === 'dock' ? 'large' : 'normal') : null));
  ipcMain.handle('tb-pinned', () => (ctx.modules.pinned ? ctx.modules.pinned.list() : []));
  ipcMain.on('tb-open-island', () => ctx.send('command', 'open'));
  ipcMain.on('tb-open', (_e, what) => {
    if (what === 'trash') shell.openExternal('shell:RecycleBinFolder').catch(() => shell.openPath('shell:RecycleBinFolder'));
    if (what === 'downloads') shell.openPath(app.getPath('downloads'));
  });
  ipcMain.on('tb-open-path', (_e, p) => {
    const dl = app.getPath('downloads');
    if (typeof p === 'string' && path.resolve(p).startsWith(path.resolve(dl))) shell.openPath(p);
  });
  ipcMain.on('tb-drag', async (e, p) => {
    if (typeof p !== 'string' || !fs.existsSync(p)) return;
    let icon = nativeImage.createFromPath(path.join(ctx.assets, 'icon32.png'));
    try { const i = await app.getFileIcon(p, { size: 'normal' }); if (!i.isEmpty()) icon = i; } catch { }
    e.sender.startDrag({ file: p, icon });
  });
  // Downloads stack: newest files first
  ipcMain.handle('tb-downloads', async () => {
    const dir = app.getPath('downloads');
    let items = [];
    try {
      items = fs.readdirSync(dir, { withFileTypes: true })
        .filter((d) => !d.name.startsWith('.') && !/^desktop\.ini$/i.test(d.name) && !/\.(crdownload|part|tmp)$/i.test(d.name))
        .map((d) => { const p = path.join(dir, d.name); let t = 0; try { t = fs.statSync(p).mtimeMs; } catch { } return { name: d.name, path: p, t }; })
        .sort((a, b) => b.t - a.t).slice(0, 16);
    } catch { return []; }
    for (const it of items) {
      try {
        const ext = path.extname(it.path).toLowerCase();
        let img = null;
        if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'].includes(ext)) { const n = nativeImage.createFromPath(it.path); if (!n.isEmpty()) img = n.resize({ height: 64 }); }
        if (!img) img = await app.getFileIcon(it.path, { size: 'large' });
        it.icon = img.toDataURL();
      } catch { }
    }
    return items;
  });
  ipcMain.on('tb-trash-menu', (e) => {
    Menu.buildFromTemplate([
      { label: 'Open', click: () => ipcMain.emit('tb-open', {}, 'trash') },
      { label: 'Empty Recycle Bin…', click: () => ctx.helperCmd('emptybin') }, // Windows shows its own confirmation
    ]).popup({ window: BrowserWindow.fromWebContents(e.sender) });
  });
  ipcMain.on('tb-peek', () => {
    // Briefly bring back the real taskbar (for its tray icons), then hide it again
    ctx.helperCmd('taskbar show');
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => { if (S().enabled) ctx.helperCmd('taskbar hide'); }, 10000);
  });
  const isDock = () => style() === 'dock';
  ipcMain.on('tb-context', (e, item) => {
    const pinnedApp = item.path && ctx.modules.pinned ? ctx.modules.pinned.isPinned(item.path) : null;
    const where = isDock() ? 'Dock' : 'taskbar';
    const tpl = [];
    if (item.path) {
      tpl.push(pinnedApp
        ? { label: isDock() ? 'Remove from Dock' : 'Unpin from taskbar', click: () => { ctx.data.pinned = ctx.data.pinned.filter((a) => a !== pinnedApp); ctx.save(); ctx.modules.pinned.broadcast(); } }
        : { label: isDock() ? 'Keep in Dock' : 'Pin to taskbar', click: () => { ctx.modules.pinned.add(item.path); ctx.modules.pinned.broadcast(); } });
      tpl.push({ label: 'Open new window', click: () => shell.openPath(item.path) });
      tpl.push({ label: 'Show in File Explorer', click: () => shell.showItemInFolder(item.path) });
    }
    if (item.hwnds && item.hwnds.length) {
      tpl.push({ type: 'separator' });
      if (isDock()) tpl.push({ label: 'Hide', click: () => item.hwnds.forEach((h) => ctx.helperCmd('minimize ' + String(h).replace(/\D/g, ''))) });
      tpl.push({ label: isDock() ? 'Quit' : item.hwnds.length > 1 ? 'Close all windows' : 'Close window', click: () => item.hwnds.forEach((h) => ctx.helperCmd('close ' + String(h).replace(/\D/g, ''))) });
    }
    tpl.push({ type: 'separator' }, { label: `Turn off ${where}`, click: () => setEnabled(false) });
    Menu.buildFromTemplate(tpl).popup({ window: BrowserWindow.fromWebContents(e.sender) });
  });
  ipcMain.on('tb-settings-menu', (e) => {
    const t = S();
    const set = (patch) => { ctx.data.settings.taskbar = { ...S(), ...patch }; ctx.save(); ctx.send('settings', ctx.settings); restyle(); };
    const tpl = [
      { label: 'Style', submenu: [
        { label: 'Dock (macOS style)', type: 'radio', checked: style() === 'dock', click: () => set({ style: 'dock' }) },
        { label: 'Notch', type: 'radio', checked: style() === 'notch', click: () => set({ style: 'notch' }) },
        { label: 'Full bar', type: 'radio', checked: style() === 'full', click: () => set({ style: 'full' }) },
      ] },
    ];
    if (isDock()) {
      tpl.push(
        { label: 'Turn Magnification On', type: 'checkbox', checked: t.magnify !== false, click: (i) => set({ magnify: i.checked }) },
        { label: 'Automatically hide and show the Dock', type: 'checkbox', checked: !!t.autohide, click: (i) => set({ autohide: i.checked }) },
        { label: 'Position on screen', submenu: ['left', 'bottom', 'right'].map((p) => ({ label: p[0].toUpperCase() + p.slice(1), type: 'radio', checked: position() === p, click: () => set({ position: p }) })) },
      );
    }
    tpl.push({ type: 'separator' },
      { label: 'Show Windows taskbar for 10 seconds', click: () => ipcMain.emit('tb-peek') },
      { label: `Turn off ${isDock() ? 'Dock' : 'taskbar replacement'}`, click: () => setEnabled(false) });
    Menu.buildFromTemplate(tpl).popup({ window: BrowserWindow.fromWebContents(e.sender) });
  });
  ipcMain.handle('taskbar-set', (_e, on) => { setEnabled(on); return S(); });

  function restyle() { if (!bar) return; tall = false; sendStyle(); place(); setupAutohide(); pollBin(); }
  screen.on('display-metrics-changed', place);

  return {
    toggle: () => setEnabled(!S().enabled),
    restyle,
    onSettings(s, prev) {
      if (!prev) return;
      const keys = (t) => JSON.stringify([t.taskbar.style, t.taskbar.magnify, t.taskbar.position, t.taskbar.autohide, t.accent, t.menubar && t.menubar.enabled]);
      if (keys(s) !== keys(prev)) restyle();
    },
    onPinned(items) { if (bar) bar.webContents.send('tb-pinned', items); },
    dispose() { disable(); },
  };
};
