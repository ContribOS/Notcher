// Pinned apps: shared by the phone deck's app launcher and the taskbar replacement.
const { ipcMain, dialog, shell, app } = require('electron');
const path = require('path');
const fs = require('fs');

module.exports = function pinned(ctx) {
  const iconCache = new Map();
  if (!Array.isArray(ctx.data.pinned)) ctx.data.pinned = [];

  async function icon(p, size = 'large') {
    const key = p + '|' + size;
    if (iconCache.has(key)) return iconCache.get(key);
    let url = null;
    try { const img = await app.getFileIcon(p, { size }); if (!img.isEmpty()) url = img.toDataURL(); } catch { }
    iconCache.set(key, url);
    return url;
  }

  const nameFor = (p) => path.basename(p).replace(/\.(exe|lnk|url|appref-ms)$/i, '');

  async function list() {
    const out = [];
    for (const a of ctx.data.pinned) out.push({ ...a, icon: await icon(a.path), exists: fs.existsSync(a.path) });
    return out;
  }

  async function broadcast() {
    const items = await list();
    ctx.send('pinned', items);
    for (const m of Object.values(ctx.modules)) if (m && m.onPinned) m.onPinned(items);
    return items;
  }

  function add(p) {
    if (!p || ctx.data.pinned.some((a) => a.path.toLowerCase() === p.toLowerCase())) return false;
    ctx.data.pinned.push({ id: ctx.uid(), path: p, name: nameFor(p) });
    ctx.save();
    return true;
  }

  function launch(id) {
    const a = ctx.data.pinned.find((x) => x.id === id);
    if (a) return shell.openPath(a.path);
    return Promise.resolve('not found');
  }

  ipcMain.handle('pinned-get', list);
  ipcMain.handle('pinned-browse', async () => {
    const r = await dialog.showOpenDialog({
      title: 'Pin an app',
      defaultPath: process.platform === 'win32' ? path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs') : undefined,
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Apps and shortcuts', extensions: ['exe', 'lnk', 'url', 'appref-ms', 'bat', 'cmd'] }, { name: 'Any file', extensions: ['*'] }],
    });
    if (!r.canceled) r.filePaths.forEach(add);
    return broadcast();
  });
  ipcMain.handle('pinned-add-path', (_e, p) => { add(p); return broadcast(); });
  ipcMain.handle('pinned-remove', (_e, id) => { ctx.data.pinned = ctx.data.pinned.filter((a) => a.id !== id); ctx.save(); return broadcast(); });
  ipcMain.handle('pinned-move', (_e, { id, dir }) => {
    const i = ctx.data.pinned.findIndex((a) => a.id === id);
    const j = i + dir;
    if (i >= 0 && j >= 0 && j < ctx.data.pinned.length) { const [x] = ctx.data.pinned.splice(i, 1); ctx.data.pinned.splice(j, 0, x); ctx.save(); }
    return broadcast();
  });
  ipcMain.handle('pinned-launch', (_e, id) => launch(id));

  return { list, add, launch, icon, broadcast, isPinned: (p) => ctx.data.pinned.find((a) => a.path.toLowerCase() === String(p).toLowerCase()) };
};
