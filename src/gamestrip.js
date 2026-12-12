// Game strip: a small click-through overlay with FPS, CPU, GPU, RAM and temperatures.
// Shows automatically over fullscreen (borderless/windowed) games, or always, or on Ctrl+Alt+G.
//  - CPU / RAM: Node.   GPU %: nvidia-smi if present, otherwise Windows GPU counters (any vendor).
//  - Temps: nvidia-smi for NVIDIA GPUs; CPU temp only if Windows exposes it (usually needs admin).
//  - FPS: Intel PresentMon (free). Point Settings at PresentMon's console .exe, or drop it in %APPDATA%\Notcher\tools.
const { BrowserWindow, ipcMain, screen, dialog, app } = require('electron');
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

module.exports = function gamestrip(ctx) {
  let strip = null;
  let manual = null;          // null = follow mode, true/false = user toggled with Ctrl+Alt+G
  let target = { pid: 0, name: '' };
  let statsProc = null, pmProc = null, pmPid = 0;
  let timer = null;
  let prevCpu = os.cpus();
  const stats = { fps: null, frametime: null, cpu: null, ram: null, gpu: null, gpuTemp: null, cpuTemp: null, vram: null, app: '', down: null, up: null };
  const frames = [];
  let nvsmi = null;

  const S = () => ctx.settings.game;
  const ignored = (name) => S().ignore.toLowerCase().split(',').map((x) => x.trim()).filter(Boolean).includes(String(name).toLowerCase());

  // ---------------------------------------------------------------- window
  const W = 720, H = 40;
  function create() {
    if (strip) return;
    strip = new BrowserWindow({
      width: W, height: H, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false,
      skipTaskbar: true, alwaysOnTop: true, focusable: false, show: false, hasShadow: false,
      webPreferences: { preload: path.join(ctx.root, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    strip.setAlwaysOnTop(true, 'screen-saver');
    strip.setIgnoreMouseEvents(true);
    strip.loadFile(path.join(ctx.root, 'renderer', 'gamestrip.html'));
    strip.on('closed', () => { strip = null; });
    strip.webContents.on('did-finish-load', () => place());
  }
  function place() {
    if (!strip) return;
    const d = screen.getPrimaryDisplay();
    const pos = S().position || 'top-center';
    const m = pos === 'top-center' ? 0 : 10;
    // in notch mode the island pill sits in the same spot: leave a gap for it, so the strip and the pill read as one long notch
    const islandTop = (ctx.settings.placement || 'top') === 'top' && pos === 'top-center';
    const gap = islandTop ? Math.round(330 * (ctx.settings.size || 1)) : 0;
    const w = islandTop ? Math.min(d.bounds.width, W + gap + 40) : W;
    const x = pos === 'top-center' ? d.bounds.x + Math.round((d.bounds.width - w) / 2) : pos === 'top-right' ? d.bounds.x + d.bounds.width - w - m : d.bounds.x + m;
    strip.setBounds({ x, y: d.bounds.y + m, width: w, height: H });
    strip.webContents.send('gstyle', { notch: pos === 'top-center', gap, accent: ctx.settings.accent });
  }

  const shouldShow = () => {
    if (manual !== null) return manual;
    if (S().mode === 'always') return true;
    if (S().mode === 'auto') return target.pid > 0 && !ignored(target.name);
    return false;
  };

  function update() {
    const show = shouldShow();
    if (show) {
      create(); place();
      if (strip.webContents.isLoading()) strip.webContents.once('did-finish-load', () => strip && strip.showInactive());
      else strip.showInactive();
      startSources();
    } else {
      if (strip) strip.hide();
      stopSources();
    }
    ctx.send('game-status', { visible: show, target, presentmon: !!presentMonPath() });
  }

  // ---------------------------------------------------------------- sources
  function cpuPercent() {
    const now = os.cpus();
    let idle = 0, total = 0;
    now.forEach((c, i) => {
      const p = prevCpu[i] || c;
      for (const k of Object.keys(c.times)) total += c.times[k] - (p.times[k] || 0);
      idle += c.times.idle - p.times.idle;
    });
    prevCpu = now;
    return total > 0 ? Math.round(100 * (1 - idle / total)) : 0;
  }

  function findNvsmi() {
    if (nvsmi !== null) return nvsmi;
    const cands = [
      path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'NVIDIA Corporation', 'NVSMI', 'nvidia-smi.exe'),
    ];
    nvsmi = cands.find((p) => fs.existsSync(p)) || '';
    return nvsmi;
  }

  function pollNvidia() {
    const exe = findNvsmi();
    if (!exe) return;
    execFile(exe, ['--query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 3000 }, (err, out) => {
      if (err || !out) return;
      const [u, t, mu, mt] = out.split('\n')[0].split(',').map((x) => Number(x.trim()));
      if (!Number.isNaN(u)) stats.gpu = u;
      if (!Number.isNaN(t)) stats.gpuTemp = t;
      if (mt) stats.vram = Math.round((100 * mu) / mt);
    });
  }

  function startStatsHelper() {
    if (statsProc || process.platform !== 'win32') return; // network speed always; GPU % when nvidia-smi isn't there
    statsProc = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ctx.helperPath('stats-helper.ps1')], { windowsHide: true });
    let buf = '';
    statsProc.stdout.setEncoding('utf8');
    statsProc.stdout.on('data', (c) => {
      buf += c; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        try {
          const j = JSON.parse(line);
          if (j.gpu != null && !findNvsmi()) stats.gpu = j.gpu;
          if (j.cpuTemp != null) stats.cpuTemp = j.cpuTemp;
          if (j.down != null) { stats.down = j.down; stats.up = j.up; }
        } catch { }
      }
    });
    statsProc.on('exit', () => { statsProc = null; });
  }

  function presentMonPath() {
    const set = S().presentmon;
    if (set && fs.existsSync(set)) return set;
    const dirs = [path.join(app.getPath('userData'), 'tools'), path.join(ctx.root, 'tools').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep)];
    for (const d of dirs) {
      try { const f = fs.readdirSync(d).find((x) => /^PresentMon.*\.exe$/i.test(x)); if (f) return path.join(d, f); } catch { }
    }
    return '';
  }

  function startPresentMon() {
    const exe = presentMonPath();
    if (!exe || !target.pid || process.platform !== 'win32') return;
    if (pmProc && pmPid === target.pid) return;
    stopPresentMon();
    pmPid = target.pid;
    const args = ['--process_id', String(target.pid), '--output_stdout', '--stop_existing_session', '--session_name', 'NotcherFPS', '--terminate_on_proc_exit'];
    pmProc = spawn(exe, args, { windowsHide: true });
    let header = null, col = -1, buf = '';
    pmProc.stdout.setEncoding('utf8');
    pmProc.stdout.on('data', (c) => {
      buf += c; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        const cells = line.split(',');
        if (!header) {
          const lower = cells.map((x) => x.toLowerCase());
          col = ['msbetweenpresents', 'frametime', 'msbetweendisplaychange'].map((n) => lower.indexOf(n)).find((x) => x >= 0) ?? -1;
          if (col >= 0) header = cells;
          continue;
        }
        const ms = Number(cells[col]);
        if (ms > 0 && ms < 1000) frames.push({ t: Date.now(), ms });
      }
    });
    pmProc.stderr.on('data', (d) => {
      const s = String(d);
      if (/access denied|failed to start trace session/i.test(s)) ctx.send('game-error', 'PresentMon needs admin rights, or your account in the "Performance Log Users" group, to read FPS.');
    });
    pmProc.on('exit', () => { pmProc = null; pmPid = 0; });
  }
  function stopPresentMon() { if (pmProc) { try { pmProc.kill(); } catch { } pmProc = null; pmPid = 0; } frames.length = 0; stats.fps = null; stats.frametime = null; }

  function computeFps() {
    const cutoff = Date.now() - 1000;
    while (frames.length && frames[0].t < cutoff) frames.shift();
    if (frames.length < 2) { stats.fps = pmProc ? stats.fps : null; return; }
    const avg = frames.reduce((s, f) => s + f.ms, 0) / frames.length;
    stats.fps = Math.round(1000 / avg);
    stats.frametime = Math.round(avg * 10) / 10;
  }

  function startSources() {
    if (timer) { startPresentMon(); return; }
    startStatsHelper();
    startPresentMon();
    timer = setInterval(() => {
      stats.cpu = cpuPercent();
      stats.ram = Math.round((100 * (os.totalmem() - os.freemem())) / os.totalmem());
      stats.app = target.name ? target.name.replace(/\.exe$/i, '') : '';
      if (findNvsmi()) pollNvidia();
      computeFps();
      if (strip && strip.isVisible()) strip.webContents.send('gstats', { ...stats, hasPresentMon: !!presentMonPath(), use24h: ctx.settings.use24h });
    }, 1000);
  }
  function stopSources() {
    clearInterval(timer); timer = null;
    if (statsProc) { try { statsProc.kill(); } catch { } statsProc = null; }
    stopPresentMon();
  }

  ctx.onHelper('fullscreen', (msg) => {
    target = { pid: msg.pid || 0, name: msg.name || '' };
    if (!target.pid) manual = manual === true ? true : null;
    update();
  });

  ipcMain.handle('game-browse-presentmon', async () => {
    const r = await dialog.showOpenDialog({ title: 'Find PresentMon (console .exe)', properties: ['openFile'], filters: [{ name: 'PresentMon', extensions: ['exe'] }] });
    if (r.canceled || !r.filePaths[0]) return S();
    ctx.data.settings.game = { ...S(), presentmon: r.filePaths[0] };
    ctx.save();
    ctx.send('settings', ctx.settings);
    update();
    return S();
  });
  ipcMain.handle('game-status', () => ({ visible: shouldShow(), target, presentmon: !!presentMonPath(), presentmonPath: presentMonPath(), nvidia: !!findNvsmi() }));
  ipcMain.on('game-toggle', () => toggle());

  function toggle() { manual = !shouldShow(); update(); }

  setTimeout(update, 1500);

  return {
    toggle,
    onSettings(s, prev) { if (!prev || JSON.stringify(s.game) !== JSON.stringify(prev.game)) { manual = null; update(); } },
    dispose() { stopSources(); if (strip) strip.destroy(); },
  };
};
