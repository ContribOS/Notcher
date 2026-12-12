// macOS-style menu bar across the top of the main screen (optional, off by default).
// Left: system menu + the active app's name and menu. Right: now playing, battery, Wi-Fi, Bluetooth, volume,
// search, Control Center (the island's controls) and the clock (opens the island's calendar).
// With the island at the top, it sits in the menu bar like a MacBook notch.
const { BrowserWindow, ipcMain, screen, Menu, shell, dialog } = require('electron');
const path = require('path');
const { execFile } = require('child_process');

const HEIGHT = 28;

module.exports = function menubar(ctx) {
  let win = null;
  let fg = { hwnd: '0', name: '', path: '' };
  let radios = { wifi: null, bt: null };
  let power = null;
  let fgTimer = null, radioTimer = null, fullscreen = false;

  const S = () => ctx.settings.menubar;
  const hwndOf = (w) => { const b = w.getNativeWindowHandle(); return (b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0))).toString(); };
  const send = (ch, p) => { if (win && !win.isDestroyed()) win.webContents.send(ch, p); };

  function place() {
    if (!win) return;
    const d = screen.getPrimaryDisplay();
    win.setBounds({ x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: HEIGHT });
    ctx.helperCmd(`appbar ${hwndOf(win)} ${Math.round(HEIGHT * d.scaleFactor)} 1`);
  }

  function create() {
    if (win) return;
    win = new BrowserWindow({
      width: 800, height: HEIGHT, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
      fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, focusable: false, show: false, hasShadow: false,
      transparent: true, backgroundColor: '#00000000',
      webPreferences: { preload: path.join(ctx.root, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    });
    win.setAlwaysOnTop(true, 'status'); // below the island, so the island sits on top like a notch
    win.loadFile(path.join(ctx.root, 'renderer', 'menubar.html'));
    win.webContents.on('did-finish-load', pushAll);
    win.once('ready-to-show', () => { place(); if (!fullscreen) win.showInactive(); });
    win.on('closed', () => { win = null; });
  }

  function pushAll() {
    send('mb-fg', fg);
    send('mb-radios', radios);
    send('audio', ctx.helperState.audio || {});
    send('media', ctx.helperState.media || {});
    send('mb-style', { accent: ctx.settings.accent, use24h: ctx.settings.use24h, islandTop: (ctx.settings.placement || 'top') === 'top' });
  }

  function enable() {
    create();
    clearInterval(fgTimer); clearInterval(radioTimer);
    fgTimer = setInterval(() => ctx.helperCmd('fg'), 700);
    radioTimer = setInterval(() => { ctx.helperCmd('radios'); ctx.helperCmd('getpower'); }, 15000);
    ctx.helperCmd('radios'); ctx.helperCmd('getpower');
  }
  function disable() {
    clearInterval(fgTimer); clearInterval(radioTimer);
    if (win) { ctx.helperCmd('appbar-off ' + hwndOf(win)); win.destroy(); win = null; }
  }
  const apply = () => (S().enabled ? enable() : disable());

  // ---------------------------------------------------------------- data
  ctx.onHelper('fg', (m) => {
    if (win && m.hwnd === hwndOf(win)) return;
    const ours = m.path && m.path.toLowerCase() === process.execPath.toLowerCase();
    if (ours) return; // keep showing the app the user was in, not Notcher itself
    fg = { hwnd: m.hwnd, path: m.path || '', name: m.desktop ? 'File Explorer' : (m.name || 'Desktop') };
    send('mb-fg', fg);
  });
  ctx.onHelper('radios', (m) => { radios = { wifi: m.wifi, bt: m.bt }; send('mb-radios', radios); ctx.send('radios', radios); });
  ctx.onHelper('power', (m) => { power = m.mode; ctx.send('power', m.mode); });
  ctx.onHelper('audio', (a) => send('audio', a));
  ctx.onHelper('media', (m) => send('media', { ...m, thumb: undefined }));
  ctx.onHelper('fullscreen', (m) => {
    fullscreen = m.pid > 0;
    if (!win) return;
    if (fullscreen) win.hide(); else win.showInactive();
  });
  ctx.onHelper('$ready', () => { if (S().enabled) enable(); else { ctx.helperCmd('radios'); ctx.helperCmd('getpower'); } });

  // ---------------------------------------------------------------- menus
  const popup = (e, tpl, x) => Menu.buildFromTemplate(tpl).popup({ window: BrowserWindow.fromWebContents(e.sender), x: Math.round(x || 0), y: HEIGHT });
  const confirm = async (what, detail) => (await dialog.showMessageBox({ type: 'question', buttons: [what, 'Cancel'], defaultId: 1, cancelId: 1, message: `Are you sure you want to ${what.toLowerCase()} your computer now?`, detail })).response === 0;
  const run = (cmd, args) => execFile(cmd, args, { windowsHide: true }, () => {});

  ipcMain.on('mb-menu', async (e, { which, x }) => {
    const h = fg.hwnd;
    if (which === 'system') {
      popup(e, [
        { label: 'About This PC', click: () => shell.openExternal('ms-settings:about') },
        { type: 'separator' },
        { label: 'System Settings…', click: () => shell.openExternal('ms-settings:') },
        { label: 'Microsoft Store…', click: () => shell.openExternal('ms-windows-store://home') },
        { type: 'separator' },
        { label: 'Force Quit…  (Task Manager)', click: () => run('taskmgr.exe', []) },
        { type: 'separator' },
        { label: 'Sleep', click: () => ctx.helperCmd('sleep') },
        { label: 'Restart…', click: async () => { if (await confirm('Restart', 'Unsaved work in open apps may be lost.')) run('shutdown.exe', ['/r', '/t', '0']); } },
        { label: 'Shut Down…', click: async () => { if (await confirm('Shut down', 'Unsaved work in open apps may be lost.')) run('shutdown.exe', ['/s', '/t', '0']); } },
        { type: 'separator' },
        { label: 'Lock Screen', click: () => ctx.helperCmd('lock') },
        { label: 'Log Out…', click: async () => { if (await confirm('Log out', 'Open apps will be closed.')) run('shutdown.exe', ['/l']); } },
      ], x);
    } else if (which === 'app') {
      const name = fg.name || 'App';
      const pinned = fg.path && ctx.modules.pinned ? ctx.modules.pinned.isPinned(fg.path) : null;
      popup(e, [
        { label: `About ${name}`, enabled: !!fg.path, click: () => shell.showItemInFolder(fg.path) },
        { type: 'separator' },
        pinned
          ? { label: 'Remove from Dock', enabled: !!fg.path, click: () => { ctx.data.pinned = ctx.data.pinned.filter((a) => a !== pinned); ctx.save(); ctx.modules.pinned.broadcast(); } }
          : { label: 'Keep in Dock', enabled: !!fg.path, click: () => { ctx.modules.pinned.add(fg.path); ctx.modules.pinned.broadcast(); } },
        { type: 'separator' },
        { label: `Hide ${name}`, click: () => ctx.helperCmd('minimize ' + h) },
        { label: `Quit ${name}`, click: () => ctx.helperCmd('close ' + h) },
      ], x);
    } else if (which === 'window') {
      popup(e, [
        { label: 'Minimize', click: () => ctx.helperCmd('minimize ' + h) },
        { label: 'Zoom', click: () => ctx.helperCmd('zoom ' + h) },
        { type: 'separator' },
        { label: 'Show Desktop', click: () => ctx.helperCmd('keys 5B,44') },
        { label: 'Task View', click: () => ctx.helperCmd('keys 5B,09') },
      ], x);
    } else if (which === 'wifi') {
      popup(e, [
        { label: radios.wifi == null ? 'Wi-Fi: not available' : `Wi-Fi: ${radios.wifi ? 'On' : 'Off'}`, enabled: false },
        { label: radios.wifi ? 'Turn Wi-Fi Off' : 'Turn Wi-Fi On', enabled: radios.wifi != null, click: () => ctx.helperCmd('radio wifi ' + (radios.wifi ? 'off' : 'on')) },
        { type: 'separator' },
        { label: 'Wi-Fi networks…', click: () => ctx.helperCmd('keys 5B,41') },
        { label: 'Network Settings…', click: () => shell.openExternal('ms-settings:network-wifi') },
      ], x);
    } else if (which === 'bt') {
      popup(e, [
        { label: radios.bt == null ? 'Bluetooth: not available' : `Bluetooth: ${radios.bt ? 'On' : 'Off'}`, enabled: false },
        { label: radios.bt ? 'Turn Bluetooth Off' : 'Turn Bluetooth On', enabled: radios.bt != null, click: () => ctx.helperCmd('radio bt ' + (radios.bt ? 'off' : 'on')) },
        { type: 'separator' },
        { label: 'Bluetooth Settings…', click: () => shell.openExternal('ms-settings:bluetooth') },
      ], x);
    } else if (which === 'sound') {
      const a = ctx.helperState.audio || {};
      popup(e, [
        { label: `Volume ${a.volume != null ? Math.round(a.volume * 100) + '%' : '–'}`, enabled: false },
        ...[0, 25, 50, 75, 100].map((v) => ({ label: `${v}%`, type: 'radio', checked: a.volume != null && Math.round(a.volume * 100) === v, click: () => ctx.helperCmd('setvol ' + (v / 100)) })),
        { type: 'separator' },
        { label: a.muted ? 'Unmute' : 'Mute', click: () => ctx.helperCmd('togglemute') },
        { label: 'Sound Settings…', click: () => shell.openExternal('ms-settings:sound') },
      ], x);
    }
  });
  ipcMain.on('mb-action', (_e, what) => {
    if (what === 'search') ctx.helperCmd('keys 5B,53');
    if (what === 'control') ctx.send('command', 'tab:controls');
    if (what === 'clock') ctx.send('command', 'tab:calendar');
    if (what === 'media') ctx.send('command', 'tab:home');
  });
  ipcMain.handle('menubar-set', (_e, on) => {
    ctx.data.settings.menubar = { ...S(), enabled: !!on };
    ctx.save();
    ctx.send('settings', ctx.settings);
    apply();
    if (ctx.modules.taskbar && ctx.modules.taskbar.restyle) ctx.modules.taskbar.restyle(); // dock hides its clock/tray when the menu bar shows them
    return S();
  });
  // quick controls in the island use these too
  ipcMain.on('radio-set', (_e, { kind, on }) => { if (['wifi', 'bt'].includes(kind)) ctx.helperCmd(`radio ${kind} ${on ? 'on' : 'off'}`); });
  ipcMain.on('power-set', (_e, mode) => { if (['eff', 'bal', 'perf'].includes(mode)) ctx.helperCmd('setpower ' + mode); });
  ipcMain.handle('quick-state', () => ({ radios, power }));

  screen.on('display-metrics-changed', place);

  return {
    onSettings(s, prev) { if (prev && (s.accent !== prev.accent || s.use24h !== prev.use24h || s.placement !== prev.placement)) pushAll(); },
    dispose: disable,
  };
};
