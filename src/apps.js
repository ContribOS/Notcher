// Launcher: every app in the Start menu (desktop apps and Microsoft Store apps), searchable from the island.
// Also the Focus log (minutes focused per day) and disk usage for the Rainmeter-style disks widget.
const { ipcMain, app, shell } = require('electron');
const { execFile, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const SKIP = /\b(uninstall|readme|help|documentation|license|release notes|website|support|manual|changelog)\b/i;

module.exports = function apps(ctx) {
  let list = null, listAt = 0, loading = null;
  const iconCache = new Map();
  if (!ctx.data.appUsage) ctx.data.appUsage = {};
  if (!Array.isArray(ctx.data.focusLog)) ctx.data.focusLog = [];

  function walkShortcuts() {
    const roots = process.platform === 'win32' ? [
      path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
      path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    ] : [];
    const out = new Map();
    const walk = (d, depth) => {
      let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of es) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) { if (depth < 4) walk(p, depth + 1); continue; }
        if (!/\.(lnk|url|appref-ms)$/i.test(e.name)) continue;
        const name = e.name.replace(/\.(lnk|url|appref-ms)$/i, '');
        if (SKIP.test(name)) continue;
        if (!out.has(name.toLowerCase())) out.set(name.toLowerCase(), { name, path: p });
      }
    };
    roots.forEach((r) => walk(r, 0));
    return out;
  }

  // Get-StartApps also lists Microsoft Store apps (Calculator, Spotify from the Store, WhatsApp…)
  function startApps() {
    return new Promise((resolve) => {
      if (process.platform !== 'win32') return resolve([]);
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress'],
        { windowsHide: true, timeout: 20000, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
          if (err || !out) return resolve([]);
          try { const j = JSON.parse(out); resolve(Array.isArray(j) ? j : [j]); } catch { resolve([]); }
        });
    });
  }

  async function load(force) {
    if (list && !force && Date.now() - listAt < 10 * 60000) return list;
    if (loading) return loading;
    loading = (async () => {
      const shortcuts = walkShortcuts();
      const store = await startApps();
      const byName = new Map();
      for (const s of shortcuts.values()) byName.set(s.name.toLowerCase(), { id: 'lnk:' + s.path, name: s.name, target: s.path, kind: 'lnk' });
      for (const a of store) {
        if (!a || !a.Name || SKIP.test(a.Name)) continue;
        const k = a.Name.toLowerCase();
        if (byName.has(k)) continue; // the shortcut is better (it has an icon)
        byName.set(k, { id: 'aumid:' + a.AppID, name: a.Name, target: a.AppID, kind: /^[a-z]:\\/i.test(a.AppID) ? 'path' : 'aumid' });
      }
      list = [...byName.values()].sort((x, y) => x.name.localeCompare(y.name));
      listAt = Date.now();
      loading = null;
      return list;
    })();
    return loading;
  }

  async function icon(item) {
    if (iconCache.has(item.id)) return iconCache.get(item.id);
    let url = null;
    if (item.kind !== 'aumid') {
      // a .lnk's own icon is the generic "shortcut" page: use the icon it points to, or the program it opens
      const tries = [];
      if (/\.lnk$/i.test(item.target)) {
        try { const l = shell.readShortcutLink(item.target); if (l.icon && /\.(exe|ico|dll)$/i.test(l.icon) && !/shell32\.dll$/i.test(l.icon)) tries.push(l.icon); if (l.target) tries.push(l.target); } catch { }
      }
      tries.push(item.target);
      for (const p of tries) {
        try { if (!fs.existsSync(p)) continue; const i = await app.getFileIcon(p, { size: 'large' }); if (!i.isEmpty()) { url = i.toDataURL(); break; } } catch { }
      }
    }
    iconCache.set(item.id, url);
    return url;
  }

  ipcMain.handle('apps-list', async (_e, { force } = {}) => {
    const items = await load(!!force);
    const usage = ctx.data.appUsage;
    const withIcons = [];
    // on Windows the island fetches sharp shell icons lazily (tb-wicon), so the list opens instantly
    const lazy = process.platform === 'win32';
    for (const it of items) withIcons.push({ ...it, icon: lazy ? (iconCache.get(it.id) || null) : await icon(it), uses: usage[it.id] || 0 });
    return withIcons;
  });
  ipcMain.handle('app-launch', (_e, id) => {
    const it = (list || []).find((x) => x.id === id);
    if (!it) return false;
    ctx.data.appUsage[id] = (ctx.data.appUsage[id] || 0) + 1;
    ctx.save();
    if (it.kind === 'aumid') spawn('explorer.exe', ['shell:AppsFolder\\' + it.target], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    else shell.openPath(it.target);
    return true;
  });

  // ---------------------------------------------------------------- focus log
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  ipcMain.handle('focus-log', (_e, minutes) => {
    const m = Math.max(0, Math.min(600, Math.round(Number(minutes) || 0)));
    if (m) { ctx.data.focusLog.push({ day: dayKey(), minutes: m, at: Date.now() }); ctx.data.focusLog = ctx.data.focusLog.slice(-1000); ctx.save(); }
    return true;
  });
  ipcMain.handle('focus-stats', () => {
    const per = {};
    for (const e of ctx.data.focusLog) per[e.day] = (per[e.day] || 0) + e.minutes;
    const days = [];
    for (let i = 6; i >= 0; i--) { const k = dayKey(Date.now() - i * 86400000); days.push({ day: k, minutes: per[k] || 0 }); }
    let streak = 0;
    for (let i = 0; i < 365; i++) { const k = dayKey(Date.now() - i * 86400000); if (per[k]) streak++; else if (i > 0) break; }
    return { today: per[dayKey()] || 0, days, streak, sessions: ctx.data.focusLog.filter((e) => e.day === dayKey()).length };
  });

  // ---------------------------------------------------------------- disks (for the disks widget)
  ipcMain.handle('disks-get', () => {
    const out = [];
    const letters = process.platform === 'win32' ? 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => l + ':\\') : ['/'];
    for (const root of letters) {
      try {
        if (process.platform === 'win32' && !fs.existsSync(root)) continue;
        const st = fs.statfsSync(root);
        const total = st.blocks * st.bsize, free = st.bavail * st.bsize;
        if (total > 0) out.push({ name: root.replace(/\\$/, ''), total, free, used: total - free });
      } catch { }
    }
    return out;
  });

  return { load };
};
