// Desktop widgets: small cards pinned to the desktop (kept below other windows).
// Types: clock, worldclock, weather, todo, photos, battery, timer, stats, calendar.
const { BrowserWindow, ipcMain, screen, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');

const TYPES = {
  clock: { name: 'Clock', w: 260, h: 140 },
  worldclock: { name: 'World clock', w: 280, h: 210, opts: { zones: ['Asia/Kolkata', 'Europe/London', 'America/New_York'] } },
  weather: { name: 'Weather', w: 280, h: 180 },
  todo: { name: 'To-do', w: 280, h: 300 },
  photos: { name: 'Photos', w: 320, h: 220, opts: { folder: '', interval: 12 } },
  battery: { name: 'Battery', w: 240, h: 150 },
  timer: { name: 'Timer', w: 270, h: 190 },
  stats: { name: 'PC stats', w: 260, h: 160 },
  calendar: { name: 'Calendar', w: 290, h: 320 },
  // Rainmeter-style
  bigdate: { name: 'Big date', w: 760, h: 230, opts: { style: 'numeral', color: '#f4f4f5' } },
  visualizer: { name: 'Visualizer', w: 440, h: 170, opts: { style: 'bars' } },
  disks: { name: 'Disks', w: 280, h: 180 },
};
const IMG = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;

module.exports = function widgets(ctx) {
  const wins = new Map(); // widget id -> BrowserWindow
  let statsTimer = null, bottomTimer = null;
  let prevCpu = os.cpus();
  if (!Array.isArray(ctx.data.widgets)) ctx.data.widgets = [];
  if (!Array.isArray(ctx.data.todos)) ctx.data.todos = [];

  const hwndOf = (w) => { const b = w.getNativeWindowHandle(); return (b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0))).toString(); };
  const toBottom = (w) => { if (w && !w.isDestroyed() && !w.isFocused()) ctx.helperCmd('bottom ' + hwndOf(w)); };
  const find = (id) => ctx.data.widgets.find((x) => x.id === id);
  const broadcast = (ch, p) => { for (const w of wins.values()) if (!w.isDestroyed()) w.webContents.send(ch, p); };

  function photosFor(wd) {
    const dir = wd.opts && wd.opts.folder;
    if (!dir || !fs.existsSync(dir)) return [];
    try {
      return fs.readdirSync(dir).filter((f) => IMG.test(f)).slice(0, 500).map((f) => pathToFileURL(path.join(dir, f)).href);
    } catch { return []; }
  }

  function payload(wd) {
    return {
      widget: wd, type: TYPES[wd.type] ? wd.type : 'clock',
      settings: { accent: ctx.settings.accent, use24h: ctx.settings.use24h, units: ctx.settings.weather.units, theme: ctx.settings.theme },
      weather: ctx.modules.weather && ctx.modules.weather.get ? ctx.modules.weather.get() : null,
      todos: ctx.data.todos,
      photos: wd.type === 'photos' ? photosFor(wd) : undefined,
    };
  }

  function open(wd) {
    if (wins.has(wd.id)) return;
    const w = new BrowserWindow({
      x: wd.x, y: wd.y, width: wd.w, height: wd.h, minWidth: 180, minHeight: 100,
      frame: false, transparent: true, backgroundColor: '#00000000', resizable: !wd.locked, movable: !wd.locked,
      skipTaskbar: true, alwaysOnTop: false, minimizable: false, maximizable: false, fullscreenable: false, show: false, hasShadow: false,
      webPreferences: { preload: path.join(ctx.root, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    });
    w.loadFile(path.join(ctx.root, 'renderer', 'widget.html'), { query: { id: wd.id } });
    w.once('ready-to-show', () => { w.showInactive(); setTimeout(() => toBottom(w), 100); });
    w.webContents.on('did-finish-load', () => w.webContents.send('wg-init', payload(find(wd.id) || wd)));
    w.on('blur', () => setTimeout(() => toBottom(w), 50));
    const remember = () => { const b = w.getBounds(); const x = find(wd.id); if (x) { Object.assign(x, { x: b.x, y: b.y, w: b.width, h: b.height }); ctx.save(); } };
    w.on('moved', remember); w.on('resized', remember);
    w.on('closed', () => wins.delete(wd.id));
    wins.set(wd.id, w);
    ensureTimers();
  }

  function add(type) {
    const t = TYPES[type];
    if (!t) return null;
    const d = screen.getPrimaryDisplay().workArea;
    const n = ctx.data.widgets.length;
    const wd = { id: ctx.uid(), type, x: d.x + d.width - t.w - 30 - (n % 3) * 30, y: d.y + 80 + (n % 6) * 40, w: t.w, h: t.h, opts: JSON.parse(JSON.stringify(t.opts || {})), locked: false };
    ctx.data.widgets.push(wd);
    ctx.save();
    open(wd);
    ctx.send('widgets', list());
    return wd;
  }

  function remove(id) {
    const w = wins.get(id);
    if (w && !w.isDestroyed()) w.destroy();
    wins.delete(id);
    ctx.data.widgets = ctx.data.widgets.filter((x) => x.id !== id);
    ctx.save();
    ctx.send('widgets', list());
  }

  function updateOpts(id, opts) {
    const wd = find(id);
    if (!wd) return;
    wd.opts = { ...(wd.opts || {}), ...opts };
    ctx.save();
    const w = wins.get(id);
    if (w) w.webContents.send('wg-init', payload(wd));
  }

  const list = () => ctx.data.widgets.map((w) => ({ id: w.id, type: w.type, name: (TYPES[w.type] || {}).name || w.type, locked: !!w.locked }));

  function cpuPercent() {
    const now = os.cpus(); let idle = 0, total = 0;
    now.forEach((c, i) => { const p = prevCpu[i] || c; for (const k of Object.keys(c.times)) total += c.times[k] - (p.times[k] || 0); idle += c.times.idle - p.times.idle; });
    prevCpu = now;
    return total > 0 ? Math.round(100 * (1 - idle / total)) : 0;
  }

  function ensureTimers() {
    if (!statsTimer) {
      statsTimer = setInterval(() => {
        if (![...wins.values()].length) return;
        const total = os.totalmem(), free = os.freemem();
        broadcast('wg-stats', { cpu: cpuPercent(), memUsed: total - free, memTotal: total, uptime: os.uptime() });
      }, 2000);
    }
    if (!bottomTimer) bottomTimer = setInterval(() => { for (const w of wins.values()) toBottom(w); }, 6000);
  }

  // ---------------------------------------------------------------- ipc
  ipcMain.handle('widgets-list', () => ({ widgets: list(), types: Object.entries(TYPES).map(([id, t]) => ({ id, name: t.name })) }));
  ipcMain.handle('widgets-add', (_e, type) => { add(type); return list(); });
  ipcMain.handle('widgets-remove', (_e, id) => { remove(id); return list(); });
  ipcMain.handle('widget-opts', (e, opts) => { const id = idFor(e.sender); if (id) updateOpts(id, opts); return true; });
  ipcMain.on('widget-menu', (e) => {
    const id = idFor(e.sender);
    const wd = find(id);
    if (!wd) return;
    const tpl = [];
    if (wd.type === 'photos') tpl.push({ label: 'Choose photo folder…', click: () => choosePhotos(id) });
    if (wd.type === 'worldclock') tpl.push({ label: 'Edit cities…', click: () => e.sender.send('wg-edit') });
    if (wd.type === 'bigdate') {
      tpl.push({ label: 'Style', submenu: [['numeral', 'Big number (05 SATURDAY)'], ['spaced', 'Spaced (sci-fi)'], ['minimal', 'Minimal'], ['neon', 'Neon'], ['serif', 'Editorial']].map(([v, l]) => ({ label: l, type: 'radio', checked: (wd.opts.style || 'spaced') === v, click: () => updateOpts(id, { style: v }) })) });
      tpl.push({ label: 'Colour', submenu: [['#ef4444', 'Red'], ['#f4f4f5', 'White'], ['#34d399', 'Mint'], ['#60a5fa', 'Blue'], ['#f472b6', 'Pink'], ['#fbbf24', 'Gold'], ['accent', 'Accent colour']].map(([v, l]) => ({ label: l, type: 'radio', checked: (wd.opts.color || '#ef4444') === v, click: () => updateOpts(id, { color: v }) })) });
    }
    if (wd.type === 'visualizer') tpl.push({ label: 'Style', submenu: [['bars', 'Bars'], ['mirror', 'Mirrored'], ['wave', 'Wave']].map(([v, l]) => ({ label: l, type: 'radio', checked: (wd.opts.style || 'bars') === v, click: () => updateOpts(id, { style: v }) })) });
    tpl.push({ label: wd.locked ? 'Unlock position' : 'Lock position', click: () => {
      wd.locked = !wd.locked; ctx.save();
      const w = wins.get(id); if (w) { w.setMovable(!wd.locked); w.setResizable(!wd.locked); w.webContents.send('wg-init', payload(wd)); }
    } });
    tpl.push({ type: 'separator' }, { label: 'Remove widget', click: () => remove(id) });
    Menu.buildFromTemplate(tpl).popup({ window: BrowserWindow.fromWebContents(e.sender) });
  });
  async function choosePhotos(id) {
    const r = await dialog.showOpenDialog({ title: 'Choose a folder of photos', properties: ['openDirectory'] });
    if (!r.canceled && r.filePaths[0]) updateOpts(id, { folder: r.filePaths[0] });
  }
  ipcMain.handle('widget-choose-photos', (e) => { const id = idFor(e.sender); if (id) return choosePhotos(id); });
  function idFor(sender) { for (const [id, w] of wins) if (!w.isDestroyed() && w.webContents === sender) return id; return null; }

  // to-dos (shared by widgets)
  const pushTodos = () => { ctx.save(); broadcast('wg-todos', ctx.data.todos); ctx.send('todos', ctx.data.todos); };
  ipcMain.handle('todo-add', (_e, text) => { const t = String(text || '').trim().slice(0, 200); if (t) { ctx.data.todos.push({ id: ctx.uid(), text: t, done: false }); pushTodos(); } return ctx.data.todos; });
  ipcMain.handle('todo-toggle', (_e, id) => { const t = ctx.data.todos.find((x) => x.id === id); if (t) { t.done = !t.done; pushTodos(); } return ctx.data.todos; });
  ipcMain.handle('todo-delete', (_e, id) => { ctx.data.todos = ctx.data.todos.filter((x) => x.id !== id); pushTodos(); return ctx.data.todos; });
  ipcMain.handle('todo-clear-done', () => { ctx.data.todos = ctx.data.todos.filter((x) => !x.done); pushTodos(); return ctx.data.todos; });

  // live data from other modules
  ctx.onSent('weather', (w) => broadcast('wg-weather', w));
  ctx.onSent('calendar-changed', () => broadcast('wg-calendar', true));

  setTimeout(() => ctx.data.widgets.forEach(open), 1800);

  return {
    onSettings(s, prev) {
      if (!prev || s.accent !== prev.accent || s.use24h !== prev.use24h || s.theme !== prev.theme || s.weather.units !== prev.weather.units) {
        for (const [id, w] of wins) { const wd = find(id); if (wd) w.webContents.send('wg-init', payload(wd)); }
      }
    },
    dispose() { clearInterval(statsTimer); clearInterval(bottomTimer); for (const w of wins.values()) if (!w.isDestroyed()) w.destroy(); },
  };
};
