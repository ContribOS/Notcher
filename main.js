// Notcher — main process
const {
  app, BrowserWindow, screen, ipcMain, clipboard, ClipboardItem, nativeImage, Tray, Menu, desktopCapturer,
  globalShortcut, Notification, shell,
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
if (process.platform === 'win32') app.setAppUserModelId('com.contribos.notcher');

// ---------------------------------------------------------------- storage
const USER = app.getPath('userData');
// The app was renamed from "Notch Island": bring the old settings and tools across once
try {
  const OLD = path.join(app.getPath('appData'), 'Notch Island');
  if (!fs.existsSync(path.join(USER, 'data.json')) && fs.existsSync(path.join(OLD, 'data.json'))) {
    fs.mkdirSync(USER, { recursive: true });
    fs.copyFileSync(path.join(OLD, 'data.json'), path.join(USER, 'data.json'));
    if (fs.existsSync(path.join(OLD, 'tools'))) fs.cpSync(path.join(OLD, 'tools'), path.join(USER, 'tools'), { recursive: true });
  }
} catch { }
const DATA_FILE = path.join(USER, 'data.json');
const CLIP_DIR = path.join(USER, 'clips');
fs.mkdirSync(CLIP_DIR, { recursive: true });

const DEFAULT_SETTINGS = {
  theme: 'glass',          // glass | liquid | black | graphite | midnight
  style: 'notch',          // notch (hangs from top edge) | floating
  hoverDelay: 120,         // ms before the island opens on hover
  clipboard: true,         // record clipboard history
  launchAtLogin: false,
  showSeconds: false,
  use24h: false,
  accent: '#34d399',
  tint: 'auto',            // auto (album art / time of day) or a soft colour
  progressStyle: 'wave',   // line | thick | wave
  size: 1,                 // island scale: 0.9 compact, 1 normal, 1.15 large
  accentFromArt: false,
  tabsHidden: [],
  focus: { minutes: 25, breakMinutes: 5, dnd: true },
  weather: { enabled: true, city: '', lat: null, lon: null, units: 'celsius' },
  agents: { enabled: true, port: 47823, notify: true },
  deck: { enabled: false, port: 47824, devices: [] },
  taskbar: { enabled: false, style: 'dock', magnify: true, position: 'bottom', autohide: 'smart' },
  menubar: { enabled: false },
  glass: { image: '' },
  game: { mode: 'auto', position: 'top-center', presentmon: '', ignore: 'chrome.exe,msedge.exe,firefox.exe,brave.exe,vlc.exe,mpc-hc64.exe,POWERPNT.EXE,Teams.exe,ms-teams.exe' },
  wallpaper: { enabled: false, file: '', fit: 'cover', muted: true, volume: 0.3, pauseFullscreen: true, pauseOnBattery: true, allDisplays: true },
  calendar: { feeds: [], remind: 10 },
  web: { sites: [], width: 980, height: 640 },
  lyrics: { view: false, pill: false },
  placement: 'top',        // top | left | right
  display: 'primary',      // primary | mouse
  stream: { twitch: '', youtube: '', youtubeKey: '', obs: { enabled: false, host: '127.0.0.1', port: 4455, password: '' }, drawer: false, drawerBounds: null },
};

let data = { settings: { ...DEFAULT_SETTINGS }, clips: [], shelf: [], reminders: [], pinned: [] };
try {
  const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  data = { ...data, ...saved, settings: { ...DEFAULT_SETTINGS, ...(saved.settings || {}) } };
  // merge nested defaults so new keys appear after updates
  for (const k of ['focus', 'glass', 'weather', 'agents', 'deck', 'taskbar', 'menubar', 'game', 'stream', 'wallpaper', 'calendar', 'web', 'lyrics']) data.settings[k] = { ...DEFAULT_SETTINGS[k], ...(data.settings[k] || {}) };
  data.settings.stream.obs = { ...DEFAULT_SETTINGS.stream.obs, ...(data.settings.stream.obs || {}) };
} catch { /* first run */ }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 1)); } catch (e) { console.error('save failed', e); }
  }, 300);
}
const uid = () => crypto.randomBytes(6).toString('hex');

// ---------------------------------------------------------------- window
const PAD = { w: 24, h: 18 }; // transparent room around the island for its shadow
// a small log file (Settings shows nothing; this is for troubleshooting). Kept next to the app when run from source.
const LOG_FILE = () => path.join(app.isPackaged ? app.getPath('userData') : __dirname, 'notcher.log');
function logLine(t) { try { fs.appendFileSync(LOG_FILE(), `${new Date().toISOString()} ${t}\n`); } catch { } }
const ISLAND = {
  collapsed: { w: 252, h: 36 },
  toast: { w: 400, h: 64 },
  expanded: { w: 720, h: 430 },
};
let win = null;
let tray = null;
let mode = 'collapsed';
let hidden = false;

let mouseDisplayId = null;
function targetDisplay() {
  if (data.settings.display === 'every') return screen.getPrimaryDisplay(); // the main island stays on the main screen
  if (data.settings.display === 'mouse') {
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    if (mode === 'collapsed' || mouseDisplayId === null) mouseDisplayId = d.id;
    return screen.getAllDisplays().find((x) => x.id === mouseDisplayId) || d;
  }
  return screen.getPrimaryDisplay();
}
// follow the mouse between monitors (only moves while the island is closed)
setInterval(() => {
  if (data.settings.display !== 'mouse' || mode !== 'collapsed' || !win) return;
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  if (d.id !== mouseDisplayId) { mouseDisplayId = d.id; applyMode(mode); }
}, 1000);

const scale = () => Math.max(0.8, Math.min(1.3, Number(data.settings.size) || 1));
function boundsFor(m, display) {
  const d = display || targetDisplay();
  const base = ISLAND[m] || ISLAND.collapsed;
  const k = scale();
  const s = { w: Math.round(base.w * k), h: Math.round(base.h * k) };
  const PAD = { w: Math.round(24 * k), h: Math.round(18 * k) };
  const place = data.settings.placement || 'top';
  const gap = data.settings.style === 'floating' ? 6 : 0;
  if (place === 'left' || place === 'right') {
    // side island: hugs the screen edge, about a third of the way down, grows inward and downward
    const w = s.w + PAD.w, h = s.h + PAD.h * 2;
    const x = place === 'left' ? d.bounds.x + gap : d.bounds.x + d.bounds.width - w - gap;
    const y = Math.round(d.workArea.y + d.workArea.height * 0.28) - PAD.h;
    return { x, y: Math.min(y, d.workArea.y + d.workArea.height - h), width: w, height: h };
  }
  const w = s.w + PAD.w * 2;
  const h = s.h + PAD.h;
  const x = Math.round(d.bounds.x + (d.bounds.width - w) / 2);
  const y = d.bounds.y + gap;
  return { x, y, width: w, height: h };
}

function applyMode(m) {
  mode = m;
  if (!win || win.isDestroyed() || app.isQuitting) return;
  win.setBounds(boundsFor(m));
  win.setAlwaysOnTop(true, 'screen-saver');
}

const ISLAND_OPTS = {
  frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false, minimizable: false,
  maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, show: false, focusable: true,
};
// ---------------------------------------------------------------- "every display": one more island per extra monitor
const extras = new Map(); // displayId -> BrowserWindow
const islandWindows = () => [win, ...extras.values()].filter((w) => w && !w.isDestroyed());
function createExtra(d) {
  const w = new BrowserWindow({
    ...boundsFor('collapsed', d), ...ISLAND_OPTS,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  w.__displayId = d.id;
  w.__mode = 'collapsed';
  w.setAlwaysOnTop(true, 'screen-saver');
  w.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  w.webContents.on('did-finish-load', () => w.webContents.setZoomFactor(scale()));
  w.once('ready-to-show', () => { if (!hidden) w.showInactive(); });
  w.on('closed', () => extras.delete(d.id));
  extras.set(d.id, w);
}
function syncExtras() {
  const want = data.settings.display === 'every' ? screen.getAllDisplays().filter((d) => d.id !== screen.getPrimaryDisplay().id) : [];
  for (const [id, w] of extras) if (!want.some((d) => d.id === id)) { w.destroy(); extras.delete(id); }
  for (const d of want) {
    if (!extras.has(d.id)) createExtra(d);
    else { const w = extras.get(d.id); w.setBounds(boundsFor(w.__mode, d)); }
  }
}
function displayOfWindow(w) { return screen.getAllDisplays().find((d) => d.id === w.__displayId) || screen.getPrimaryDisplay(); }
// commands from shortcuts/tray go to the island on the screen the mouse is on
function sendCommand(c) {
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const target = extras.get(d.id) || win;
  if (target && !target.isDestroyed()) target.webContents.send('command', c);
}

function createWindow() {
  win = new BrowserWindow({
    ...boundsFor('collapsed'),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    focusable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(scale()));
  win.once('ready-to-show', () => win.showInactive());
  // Re-assert topmost periodically: Windows sometimes drops it after fullscreen apps / explorer restarts.
  setInterval(() => { if (win && !win.isDestroyed() && !hidden) win.setAlwaysOnTop(true, 'screen-saver'); }, 5000);
}

const sentListeners = {};
const ALERT_CHANNELS = {
  'agent-alert': (p) => ({ icon: 'bot', title: p.kind === 'input' ? `${p.name} needs you` : `${p.name} finished`, sub: [p.message, p.project].filter(Boolean).join(' · ') }),
  'reminder-due': (p) => ({ icon: 'bell', title: p.text, sub: 'Reminder' }),
  'calendar-alert': (p) => ({ icon: 'calendar', title: p.title, sub: `Starts ${new Date(p.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${p.location ? ' · ' + p.location : ''}` }),
  'stream-alert': (p) => ({ icon: 'broadcast', title: { 'rec-start': 'Recording started', 'rec-stop': 'Recording saved', 'live-start': "You're live", 'live-stop': 'Stream ended' }[p.kind] || 'OBS', sub: p.path || 'OBS' }),
  'deck-pair': (p) => ({ icon: 'phone', title: `"${p.name}" asked to control this PC`, sub: 'Phone deck' }),
  'mic-call': (p) => ({ icon: 'mic', title: `${p.apps.join(', ')} started using your mic`, sub: 'Call' }),
};
function logAlert(entry) {
  if (!Array.isArray(data.alerts)) data.alerts = [];
  data.alerts.unshift({ id: uid(), at: Date.now(), read: false, ...entry });
  data.alerts = data.alerts.slice(0, 100);
  save();
  for (const w of islandWindows()) w.webContents.send('alerts', data.alerts);
}
function send(channel, payload) {
  if (channel === 'command') { sendCommand(payload); return; }
  for (const w of islandWindows()) w.webContents.send(channel, payload);
  if (ALERT_CHANNELS[channel]) { try { logAlert({ kind: channel, ...ALERT_CHANNELS[channel](payload) }); } catch { } }
  (sentListeners[channel] || []).forEach((fn) => { try { fn(payload); } catch { } });
}
ipcMain.handle('alerts-get', () => data.alerts || []);
ipcMain.handle('alerts-read', () => { (data.alerts || []).forEach((a) => { a.read = true; }); save(); return data.alerts; });
ipcMain.handle('alerts-clear', () => { data.alerts = []; save(); return []; });
ipcMain.handle('alert-add', (_e, a) => { logAlert({ kind: 'custom', icon: String(a.icon || 'bell'), title: String(a.title || '').slice(0, 200), sub: String(a.sub || '').slice(0, 200) }); return true; });

// ---------------------------------------------------------------- windows helper
let helper = null;
let helperReady = false;
let helperRestarts = 0;
const helperState = { media: { active: false }, audio: {}, bright: null };

function helperPath(name = 'win-helper.ps1') {
  return path.join(__dirname, 'helper', name).replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
}

function startHelper() {
  if (process.platform !== 'win32') return;
  try {
    helper = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', helperPath()], {
      windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (e) { console.error('helper spawn failed', e); return; }
  let buf = '';
  helper.stdout.setEncoding('utf8');
  helper.stdout.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line.startsWith('{')) { try { onHelper(JSON.parse(line)); } catch { /* partial / noise */ } }
    }
  });
  helper.stderr.on('data', (d) => { console.error('[helper]', String(d).trim()); logLine('[helper stderr] ' + String(d).trim().slice(0, 2000)); });
  helper.on('exit', () => {
    helper = null; helperReady = false;
    if (!app.isQuitting && helperRestarts < 5) { helperRestarts++; setTimeout(startHelper, 2000); }
  });
}

function helperCmd(cmd) {
  if (helper && helper.stdin.writable) helper.stdin.write(cmd + '\n');
}

const helperListeners = {};
function onHelperType(type, fn) { (helperListeners[type] = helperListeners[type] || []).push(fn); }

let mediaThumb = null;
function onHelper(msg) {
  (helperListeners[msg.type] || []).forEach((fn) => { try { fn(msg); } catch (e) { console.error('listener', msg.type, e); } });
  switch (msg.type) {
    case 'ready': helperReady = true; helperRestarts = 0; (helperListeners.$ready || []).forEach((fn) => fn()); break;
    case 'media':
      if (msg.thumbChanged) mediaThumb = msg.thumb || null;
      helperState.media = { ...msg, thumb: mediaThumb, receivedAt: Date.now() };
      send('media', helperState.media);
      break;
    case 'audio': {
      const prevMic = helperState.audio.mic;
      helperState.audio = msg;
      send('audio', msg);
      if (pendingMicToast && prevMic !== undefined) { pendingMicToast = false; send('mic-toast', !!msg.mic); }
      break;
    }
    case 'bright': helperState.bright = msg.value; send('bright', msg.value); break;
    case 'mic-use': {
      const was = (helperState.micUse && helperState.micUse.apps.length) || 0;
      helperState.micUse = { apps: msg.apps || [], since: msg.since || Date.now() };
      send('mic-use', helperState.micUse);
      if (!was && helperState.micUse.apps.length) send('mic-call', helperState.micUse);
      break;
    }
    case 'clipboard': setTimeout(captureClipboard, 60); break;
    case 'error': console.error('[helper error]', msg.where, msg.message); logLine(`[helper error] ${msg.where} ${msg.message}`); break;
  }
}

// ---------------------------------------------------------------- clipboard history
const MAX_CLIPS = 60;
let lastSig = '';
let suppressUntil = 0;

function pushClip(clip) {
  // dedupe: same signature moves to top
  const existing = data.clips.findIndex((c) => c.sig === clip.sig);
  if (existing >= 0) {
    const [old] = data.clips.splice(existing, 1);
    old.time = Date.now();
    data.clips.unshift(old);
  } else {
    data.clips.unshift(clip);
    // trim unpinned beyond limit
    let unpinned = 0;
    data.clips = data.clips.filter((c) => {
      if (c.pinned) return true;
      unpinned++;
      if (unpinned > MAX_CLIPS) { if (c.file && c.type === 'image') fs.rm(c.file, () => {}); return false; }
      return true;
    });
  }
  save();
  send('clips', data.clips);
}

const FILE_FMT = 'electron application/osclipboard;format="FileNameW"';
let capturing = false;
async function captureClipboard() {
  if (!data.settings.clipboard || Date.now() < suppressUntil || capturing) return;
  capturing = true;
  try {
    const items = await clipboard.read();
    const item = items && items[0];
    if (!item) return;
    const types = item.types || [];

    if (types.includes('text/plain')) {
      const text = await (await item.getType('text/plain')).text();
      if (text && text.trim()) {
        const sig = 't:' + crypto.createHash('md5').update(text).digest('hex');
        if (sig === lastSig) return;
        lastSig = sig;
        const isLink = /^(https?:\/\/|www\.)\S+$/i.test(text.trim());
        pushClip({ id: uid(), type: isLink ? 'link' : 'text', text: text.slice(0, 20000), sig, time: Date.now(), pinned: false });
        return;
      }
    }

    const imgType = types.find((t) => t.startsWith('image/'));
    if (imgType) {
      const buf = Buffer.from(await (await item.getType(imgType)).arrayBuffer());
      const img = nativeImage.createFromBuffer(buf);
      if (img.isEmpty()) return;
      const sig = 'i:' + crypto.createHash('md5').update(img.resize({ width: 48 }).toBitmap()).digest('hex');
      if (sig === lastSig) return;
      lastSig = sig;
      const id = uid();
      const file = path.join(CLIP_DIR, id + '.png');
      fs.writeFileSync(file, img.toPNG());
      const size = img.getSize();
      const thumb = img.resize({ height: Math.min(140, size.height) }).toDataURL();
      pushClip({ id, type: 'image', file, thumb, w: size.width, h: size.height, sig, time: Date.now(), pinned: false });
      return;
    }

    if (process.platform === 'win32' && (types.includes(FILE_FMT) || await clipboard.has(FILE_FMT))) {
      const blob = await item.getType(FILE_FMT);
      const p = Buffer.from(await blob.arrayBuffer()).toString('ucs2').replace(/\0[\s\S]*$/, '');
      if (p) {
        const sig = 'f:' + p;
        if (sig === lastSig) return;
        lastSig = sig;
        pushClip({ id: uid(), type: 'file', text: p, sig, time: Date.now(), pinned: false });
      }
    }
  } catch (e) {
    if (!captureClipboard.warned) { captureClipboard.warned = true; console.error('clipboard capture', e); }
  } finally {
    capturing = false;
  }
}

// fallback polling when the helper is not running (non-Windows dev, or helper failure)
setInterval(() => { if (!helperReady) captureClipboard(); }, 1200);

// ---------------------------------------------------------------- system stats
let prevCpu = os.cpus();
function cpuPercent() {
  const now = os.cpus();
  let idle = 0, total = 0;
  now.forEach((c, i) => {
    const p = prevCpu[i] || c;
    for (const k of Object.keys(c.times)) total += c.times[k] - (p.times[k] || 0);
    idle += c.times.idle - p.times.idle;
  });
  prevCpu = now;
  return total > 0 ? Math.max(0, Math.min(100, 100 * (1 - idle / total))) : 0;
}
setInterval(() => {
  const total = os.totalmem(), free = os.freemem();
  send('stats', { cpu: cpuPercent(), memUsed: total - free, memTotal: total, uptime: os.uptime() });
}, 2000);

// ---------------------------------------------------------------- reminders
const REPEAT_MS = { daily: 86400000, weekly: 7 * 86400000 };
function checkReminders() {
  const now = Date.now();
  let changed = false;
  for (const r of data.reminders) {
    if (!r.fired && r.due <= now) {
      fireReminder(r);
      changed = true;
      if (REPEAT_MS[r.repeat]) {
        while (r.due <= now) r.due += REPEAT_MS[r.repeat];
      } else {
        r.fired = true;
      }
    }
  }
  if (changed) { save(); send('reminders', data.reminders); }
}
function fireReminder(r) {
  send('reminder-due', r);
  notify('Reminder', r.text);
}
setInterval(checkReminders, 3000);

function notify(title, body) {
  try { if (Notification.isSupported()) new Notification({ title, body, icon: path.join(__dirname, 'assets', 'icon.png'), silent: false }).show(); } catch { }
}

// ---------------------------------------------------------------- IPC
ipcMain.handle('init', (e) => ({
  settings: data.settings, clips: data.clips, shelf: data.shelf, reminders: data.reminders,
  media: helperState.media, audio: helperState.audio, bright: helperState.bright,
  alerts: data.alerts || [], micUse: helperState.micUse || { apps: [] }, todos: data.todos || [],
  platform: process.platform, version: app.getVersion(),
  extra: BrowserWindow.fromWebContents(e.sender) !== win,
}));

ipcMain.handle('set-mode', (e, m) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w || w === win) { applyMode(m); return true; }
  w.__mode = m;
  w.setBounds(boundsFor(m, displayOfWindow(w)));
  w.setAlwaysOnTop(true, 'screen-saver');
  return true;
});
ipcMain.on('focus-window', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.focus(); });

// ---------------------------------------------------------------- liquid glass: a snapshot of what's behind the island
// The island is excluded from screen capture while this theme is on, so it doesn't photograph itself.
ipcMain.handle('glass-snapshot', async (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w || data.settings.theme !== 'liquid') return null;
  const d = w === win ? targetDisplay() : displayOfWindow(w);
  const area = boundsFor('expanded', d);
  const sf = d.scaleFactor || 1;
  try {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * sf), height: Math.round(d.size.height * sf) } });
    const src = sources.find((x) => String(x.display_id) === String(d.id)) || sources[0];
    if (!src || src.thumbnail.isEmpty()) return null;
    const img = src.thumbnail.crop({
      x: Math.round((area.x - d.bounds.x) * sf), y: Math.round((area.y - d.bounds.y) * sf),
      width: Math.round(area.width * sf), height: Math.round(area.height * sf),
    });
    return { url: 'data:image/jpeg;base64,' + img.toJPEG(72).toString('base64'), x: area.x, y: area.y, w: area.width, h: area.height };
  } catch { return null; }
});
function applyZoom() { for (const w of islandWindows()) w.webContents.setZoomFactor(scale()); }
function applyGlassProtection() { for (const w of islandWindows()) w.setContentProtection(data.settings.theme === 'liquid'); }

ipcMain.handle('save-settings', (_e, s) => {
  const prevStyle = data.settings.style + data.settings.placement + data.settings.display;
  const prev = data.settings;
  data.settings = { ...data.settings, ...s };
  if (s.launchAtLogin !== undefined) setLogin(s.launchAtLogin);
  for (const m of Object.values(modules)) if (m && m.onSettings) { try { m.onSettings(data.settings, prev); } catch (e) { console.error(e); } }
  save();
  if (prevStyle !== data.settings.style + data.settings.placement + data.settings.display) { mouseDisplayId = null; applyMode(mode); syncExtras(); }
  applyGlassProtection();
  if (s.size !== undefined) { applyZoom(); applyMode(mode); syncExtras(); }
  rebuildTray();
  return data.settings;
});

// clipboard actions
ipcMain.handle('clip-copy', async (_e, id) => {
  const c = data.clips.find((x) => x.id === id);
  if (!c) return false;
  suppressUntil = Date.now() + 600;
  try {
    if (c.type === 'image') {
      if (!fs.existsSync(c.file)) return false;
      const png = fs.readFileSync(c.file);
      await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
    } else {
      await clipboard.writeText(c.text);
    }
  } catch (e) { console.error('clip-copy', e); return false; }
  lastSig = c.sig;
  pushClip(c); // move to top
  return true;
});
ipcMain.handle('clip-pin', (_e, id) => { const c = data.clips.find((x) => x.id === id); if (c) c.pinned = !c.pinned; save(); send('clips', data.clips); });
ipcMain.handle('clip-delete', (_e, id) => {
  const c = data.clips.find((x) => x.id === id);
  if (c && c.type === 'image' && c.file) fs.rm(c.file, () => {});
  data.clips = data.clips.filter((x) => x.id !== id); save(); send('clips', data.clips);
});
ipcMain.handle('clip-clear', () => {
  data.clips.filter((c) => !c.pinned && c.type === 'image').forEach((c) => fs.rm(c.file, () => {}));
  data.clips = data.clips.filter((c) => c.pinned); save(); send('clips', data.clips);
});

// shelf
const iconCache = new Map();
async function iconFor(p) {
  if (iconCache.has(p)) return iconCache.get(p);
  let url = null;
  try {
    const ext = path.extname(p).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'].includes(ext)) {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) url = img.resize({ height: 64 }).toDataURL();
    }
    if (!url) url = (await app.getFileIcon(p, { size: 'large' })).toDataURL();
  } catch { }
  iconCache.set(p, url);
  return url;
}
async function shelfPayload() {
  const items = [];
  for (const s of data.shelf) {
    const exists = fs.existsSync(s.path);
    let size = 0, isDir = false;
    if (exists) { try { const st = fs.statSync(s.path); size = st.size; isDir = st.isDirectory(); } catch { } }
    items.push({ ...s, name: path.basename(s.path), exists, size, isDir, icon: exists ? await iconFor(s.path) : null });
  }
  return items;
}
ipcMain.handle('shelf-get', shelfPayload);
ipcMain.handle('shelf-add', async (_e, paths) => {
  for (const p of paths) if (p && !data.shelf.some((s) => s.path === p)) data.shelf.push({ path: p, added: Date.now() });
  save(); const items = await shelfPayload(); send('shelf', items); return items;
});
ipcMain.handle('shelf-remove', async (_e, p) => { data.shelf = data.shelf.filter((s) => s.path !== p); save(); const items = await shelfPayload(); send('shelf', items); return items; });
ipcMain.handle('shelf-clear', async () => { data.shelf = []; save(); send('shelf', []); return []; });
ipcMain.handle('open-path', (_e, p) => shell.openPath(p));
ipcMain.handle('show-in-folder', (_e, p) => shell.showItemInFolder(p));
ipcMain.handle('open-external', (_e, url) => {
  if (/^https?:\/\//i.test(url)) return shell.openExternal(url);
  if (/^www\./i.test(url)) return shell.openExternal('https://' + url);
});
ipcMain.on('start-drag', async (e, paths) => {
  const list = (Array.isArray(paths) ? paths : [paths]).filter((p) => fs.existsSync(p));
  if (!list.length) return;
  let icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon32.png'));
  try { const i = await app.getFileIcon(list[0], { size: 'normal' }); if (!i.isEmpty()) icon = i; } catch { }
  e.sender.startDrag({ file: list[0], files: list, icon });
});

// reminders
ipcMain.handle('reminder-add', (_e, r) => {
  data.reminders.push({ id: uid(), text: String(r.text || 'Reminder').slice(0, 200), due: Number(r.due), repeat: r.repeat || 'none', fired: false, created: Date.now() });
  data.reminders.sort((a, b) => a.due - b.due);
  save(); send('reminders', data.reminders); return data.reminders;
});
ipcMain.handle('reminder-done', (_e, id) => {
  const r = data.reminders.find((x) => x.id === id);
  if (r && REPEAT_MS[r.repeat]) { r.fired = false; } else { data.reminders = data.reminders.filter((x) => x.id !== id); }
  save(); send('reminders', data.reminders); return data.reminders;
});
ipcMain.handle('reminder-delete', (_e, id) => { data.reminders = data.reminders.filter((x) => x.id !== id); save(); send('reminders', data.reminders); return data.reminders; });
ipcMain.handle('reminder-snooze', (_e, { id, minutes }) => {
  const r = data.reminders.find((x) => x.id === id);
  if (r) {
    if (REPEAT_MS[r.repeat]) {
      // snoozing a repeating reminder creates a one-off copy
      data.reminders.push({ id: uid(), text: r.text, due: Date.now() + minutes * 60000, repeat: 'none', fired: false, created: Date.now() });
    } else { r.due = Date.now() + minutes * 60000; r.fired = false; }
    data.reminders.sort((a, b) => a.due - b.due);
  }
  save(); send('reminders', data.reminders); return data.reminders;
});
ipcMain.handle('notify', (_e, { title, body }) => notify(title, body));

// media / audio / brightness
ipcMain.on('media', (_e, op) => helperCmd('media ' + op));
ipcMain.on('seek', (_e, sec) => helperCmd('seek ' + Number(sec)));
ipcMain.on('set-volume', (_e, v) => helperCmd('setvol ' + Number(v).toFixed(3)));
ipcMain.on('toggle-mute', () => helperCmd('togglemute'));
ipcMain.on('toggle-mic', () => helperCmd('togglemic'));
ipcMain.on('set-brightness', (_e, v) => helperCmd('setbright ' + Math.round(v)));
ipcMain.on('refresh-audio', () => { helperCmd('getaudio'); helperCmd('getbright'); });
ipcMain.on('open-settings-uri', (_e, uri) => {
  const allowed = ['ms-settings:network-wifi', 'ms-settings:bluetooth', 'ms-settings:nightlight', 'ms-settings:quiethours', 'ms-settings:powersleep', 'ms-settings:display', 'ms-settings:sound'];
  if (allowed.includes(uri)) shell.openExternal(uri);
});
ipcMain.on('quit', () => { app.isQuitting = true; app.quit(); });

// ---------------------------------------------------------------- tray, login item, shortcuts
function setLogin(on) {
  // Store (MSIX) builds start at login through their package's startup task, which the user controls in Windows Settings
  if (process.windowsStore) { shell.openExternal('ms-settings:startupapps').catch(() => { }); return; }
  try { app.setLoginItemSettings({ openAtLogin: !!on, path: process.execPath, args: app.isPackaged ? [] : [path.resolve(__dirname)] }); } catch { }
}

function rebuildTray() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: hidden ? 'Show island' : 'Hide island', click: toggleHidden },
    { label: 'Open island', click: () => { if (hidden) toggleHidden(); send('command', 'open'); } },
    { type: 'separator' },
    { label: 'Hangs from top edge (notch)', type: 'radio', checked: data.settings.style === 'notch', click: () => { data.settings.style = 'notch'; save(); applyMode(mode); send('settings', data.settings); } },
    { label: 'Floating', type: 'radio', checked: data.settings.style === 'floating', click: () => { data.settings.style = 'floating'; save(); applyMode(mode); send('settings', data.settings); } },
    { type: 'separator' },
    { label: 'Launch at login', type: 'checkbox', checked: !!data.settings.launchAtLogin, click: (i) => { data.settings.launchAtLogin = i.checked; setLogin(i.checked); save(); send('settings', data.settings); } },
    { label: 'Record clipboard history', type: 'checkbox', checked: !!data.settings.clipboard, click: (i) => { data.settings.clipboard = i.checked; save(); send('settings', data.settings); } },
    { type: 'separator' },
    { label: 'Quit Notcher', click: () => { app.isQuitting = true; app.quit(); } },
  ]));
}

function toggleHidden() {
  hidden = !hidden;
  for (const w of islandWindows()) { if (hidden) w.hide(); else w.showInactive(); }
  rebuildTray();
}

let pendingMicToast = false;
function registerShortcuts() {
  const reg = (acc, fn) => { try { if (!globalShortcut.register(acc, fn)) console.warn('shortcut taken:', acc); } catch { } };
  reg('Control+Alt+Space', () => { if (hidden) toggleHidden(); send('command', 'toggle'); });
  reg('Control+Alt+V', () => { if (hidden) toggleHidden(); send('command', 'clipboard'); });
  reg('Control+Alt+M', () => { pendingMicToast = true; helperCmd('togglemic'); });
  reg('Control+Alt+H', toggleHidden);
  reg('Control+Alt+G', () => modules.game && modules.game.toggle());
  reg('Control+Alt+T', () => modules.taskbar && modules.taskbar.toggle());
  reg('Control+Alt+C', () => modules.stream && modules.stream.toggleDrawer());
  reg('Control+Alt+W', () => modules.web && modules.web.toggle());
}

app.on('second-instance', () => { if (hidden) toggleHidden(); send('command', 'open'); });

// ---------------------------------------------------------------- feature modules
const modules = {};
const ctx = {
  app, data, save, notify, uid,
  send: (ch, p) => send(ch, p),
  helperCmd: (c) => helperCmd(c),
  onHelper: onHelperType,
  helperPath,
  helperState,
  islandWindow: () => win,
  assets: path.join(__dirname, 'assets'),
  root: __dirname,
  modules,
  shelfPayload: () => shelfPayload(),
  onSent: (ch, fn) => { (sentListeners[ch] = sentListeners[ch] || []).push(fn); },
  get settings() { return data.settings; },
};

app.whenReady().then(() => {
  const { session } = require('electron');
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    desktopCapturer.getSources({ types: ['screen'] }).then((sources) => callback(sources[0] ? { video: sources[0], audio: 'loopback' } : {})).catch(() => callback({}));
  });
  createWindow();
  startHelper();
  modules.glass = require('./src/glass')(ctx);
  modules.pinned = require('./src/pinned')(ctx);
  modules.weather = require('./src/weather')(ctx);
  modules.agents = require('./src/agents')(ctx);
  modules.deck = require('./src/deck')(ctx);
  modules.taskbar = require('./src/taskbar')(ctx);
  modules.game = require('./src/gamestrip')(ctx);
  modules.stream = require('./src/stream')(ctx);
  modules.calendar = require('./src/calendar')(ctx);
  modules.lyrics = require('./src/lyrics')(ctx);
  modules.web = require('./src/webdrawer')(ctx);
  modules.wallpaper = require('./src/wallpaper')(ctx);
  modules.widgets = require('./src/widgets')(ctx);
  modules.menubar = require('./src/menubar')(ctx);
  modules.usage = require('./src/usage')(ctx);
  modules.calls = require('./src/calls')(ctx);
  modules.apps = require('./src/apps')(ctx);
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon16.png' : 'icon32.png')));
  tray.setToolTip('Notcher');
  tray.on('click', () => { if (hidden) toggleHidden(); else send('command', 'toggle'); });
  rebuildTray();
  registerShortcuts();
  if (data.settings.launchAtLogin) setLogin(true);
  screen.on('display-metrics-changed', () => { applyMode(mode); syncExtras(); });
  screen.on('display-added', () => { applyMode(mode); syncExtras(); });
  screen.on('display-removed', () => { applyMode(mode); syncExtras(); });
  setTimeout(() => { syncExtras(); applyGlassProtection(); }, 1500);
});

// Quitting: first let the helper give Windows its taskbar back and release the screen edges,
// while all our windows still exist; then quit for real.
let helperReleased = false;
app.on('before-quit', (e) => {
  app.isQuitting = true;
  if (helperReleased || !helper || helper.exitCode !== null) return;
  e.preventDefault();
  const go = () => { if (helperReleased) return; helperReleased = true; app.quit(); };
  helper.once('exit', go);
  setTimeout(go, 2500);
  try { helper.stdin.write('quit\n'); } catch { go(); }
});
process.on('uncaughtException', (err) => { logLine('[main error] ' + (err && err.stack || err)); console.error(err); });
app.on('web-contents-created', (_e, wc) => wc.on('console-message', (ev) => { const lvl = ev.level; if (lvl === 'error' || lvl === 3) logLine(`[page error] ${String(wc.getURL()).split('/').pop()} ${ev.message}`); }));
let quitDone = false;
app.on('will-quit', (e) => {
  if (quitDone) return;
  globalShortcut.unregisterAll();
  for (const m of Object.values(modules)) if (m && m.dispose) { try { m.dispose(); } catch { } }
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 1)); } catch { }
  quitDone = true;
  if (helper && helper.exitCode === null) { try { helper.stdin.write('quit\n'); } catch { } setTimeout(() => { try { helper.kill(); } catch { } }, 300); }
});
app.on('window-all-closed', (e) => e.preventDefault());
