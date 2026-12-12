// Web drawer: pinned sites (WhatsApp Web, ChatGPT, YouTube Music, Gmail…) in a rounded drawer under the island.
// Stays on top, including over borderless games. Ctrl+Alt+W toggles it. Each site keeps its page alive while
// the drawer is hidden, and logins persist in their own storage, separate from the app.
const { BrowserWindow, WebContentsView, ipcMain, screen, shell, session } = require('electron');
const path = require('path');

const HEADER = 44;

module.exports = function webdrawer(ctx) {
  let win = null;
  const views = new Map(); // siteId -> WebContentsView
  let currentId = null;
  const S = () => ctx.settings.web;

  const part = session.fromPartition('persist:notch-web');
  const ALLOWED_PERMS = new Set(['fullscreen', 'clipboard-sanitized-write', 'media', 'notifications']);
  part.setPermissionRequestHandler((_wc, perm, cb) => cb(ALLOWED_PERMS.has(perm)));
  part.setUserAgent(part.getUserAgent().replace(/\s*Electron\/\S+/, '').replace(/\s*notch(?:-island|er)\/\S+/i, ''));

  const normUrl = (u) => { u = String(u || '').trim(); if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { return new URL(u).href; } catch { return null; } };

  function size() {
    const d = screen.getPrimaryDisplay().workArea;
    const w = Math.min(S().width || 980, d.width - 40), h = Math.min(S().height || 640, d.height - 80);
    return { x: Math.round(d.x + (d.width - w) / 2), y: d.y + 52, width: w, height: h };
  }

  function layoutView() {
    if (!win || !currentId || !views.has(currentId)) return;
    const [w, h] = win.getContentSize();
    views.get(currentId).setBounds({ x: 8, y: HEADER, width: w - 16, height: h - HEADER - 8 });
  }

  function create() {
    if (win) return;
    win = new BrowserWindow({
      ...size(), frame: false, transparent: true, backgroundColor: '#00000000', resizable: true, minWidth: 420, minHeight: 320,
      skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: true, maximizable: false, fullscreenable: false,
      webPreferences: { preload: path.join(ctx.root, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.loadFile(path.join(ctx.root, 'renderer', 'webdrawer.html'));
    win.on('resize', layoutView);
    win.on('resized', () => { const [w, h] = win.getSize(); ctx.data.settings.web = { ...S(), width: w, height: h }; ctx.save(); });
    win.on('closed', () => { win = null; views.clear(); currentId = null; });
    win.webContents.on('did-finish-load', publish);
  }

  function viewFor(site) {
    if (views.has(site.id)) return views.get(site.id);
    const v = new WebContentsView({ webPreferences: { partition: 'persist:notch-web', sandbox: true, contextIsolation: true, nodeIntegration: false } });
    v.setBorderRadius && v.setBorderRadius(14);
    const wc = v.webContents;
    wc.setWindowOpenHandler(({ url }) => {
      // same-site popups stay in the drawer, everything else opens in the normal browser
      try { if (new URL(url).hostname.endsWith(new URL(site.url).hostname.replace(/^www\./, ''))) { wc.loadURL(url); return { action: 'deny' }; } } catch { }
      if (/^https?:/i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
    wc.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'Escape' && !wc.isLoadingMainFrame()) { hide(); } });
    const upd = () => publish();
    wc.on('did-navigate', upd); wc.on('did-navigate-in-page', upd); wc.on('page-title-updated', upd);
    wc.on('page-favicon-updated', (_e, icons) => { site._icon = icons[0]; publish(); });
    wc.on('did-start-loading', upd); wc.on('did-stop-loading', upd);
    wc.loadURL(site.url);
    views.set(site.id, v);
    return v;
  }

  function show(id) {
    const sites = S().sites || [];
    const site = sites.find((s) => s.id === id) || sites.find((s) => s.id === currentId) || sites[0];
    create();
    if (site) {
      if (currentId && views.has(currentId) && currentId !== site.id) win.contentView.removeChildView(views.get(currentId));
      const v = viewFor(site);
      win.contentView.addChildView(v);
      currentId = site.id;
      layoutView();
    }
    const showNow = () => { win.setBounds({ ...win.getBounds(), ...(win.isVisible() ? {} : { x: size().x, y: size().y }) }); win.show(); win.focus(); if (currentId) views.get(currentId).webContents.focus(); publish(); };
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', showNow); else showNow();
  }
  function hide() { if (win) win.hide(); }
  function toggle() { if (win && win.isVisible()) hide(); else show(); }

  function publish() {
    if (!win) return;
    const cur = currentId && views.get(currentId);
    win.webContents.send('web-state', {
      sites: (S().sites || []).map((s) => ({ id: s.id, name: s.name, url: s.url, icon: s._icon || null })),
      current: currentId,
      title: cur ? cur.webContents.getTitle() : '',
      url: cur ? cur.webContents.getURL() : '',
      loading: cur ? cur.webContents.isLoading() : false,
      canBack: cur ? cur.webContents.navigationHistory.canGoBack() : false,
      canForward: cur ? cur.webContents.navigationHistory.canGoForward() : false,
    });
  }

  function saveSites(sites) { ctx.data.settings.web = { ...S(), sites }; ctx.save(); ctx.send('settings', ctx.settings); publish(); }

  ipcMain.handle('web-sites', () => S().sites || []);
  ipcMain.handle('web-add', (_e, { name, url }) => {
    const u = normUrl(url);
    if (!u) return { error: "That doesn't look like a web address." };
    const sites = [...(S().sites || []), { id: ctx.uid(), name: String(name || new URL(u).hostname.replace(/^www\./, '')).slice(0, 30), url: u }];
    saveSites(sites);
    return { sites };
  });
  ipcMain.handle('web-remove', (_e, id) => {
    const v = views.get(id);
    if (v) { if (win && currentId === id) win.contentView.removeChildView(v); v.webContents.close(); views.delete(id); if (currentId === id) currentId = null; }
    const sites = (S().sites || []).filter((s) => s.id !== id);
    saveSites(sites);
    return { sites };
  });
  ipcMain.on('web-open', (_e, id) => show(id));
  ipcMain.on('web-hide', hide);
  ipcMain.on('web-nav', (_e, op) => {
    const v = currentId && views.get(currentId);
    if (!v) return;
    const h = v.webContents.navigationHistory;
    if (op === 'back' && h.canGoBack()) h.goBack();
    else if (op === 'forward' && h.canGoForward()) h.goForward();
    else if (op === 'reload') v.webContents.reload();
    else if (op === 'home') { const s = (S().sites || []).find((x) => x.id === currentId); if (s) v.webContents.loadURL(s.url); }
    else if (op === 'external') shell.openExternal(v.webContents.getURL());
  });

  return { toggle, show, hide, dispose() { if (win) win.destroy(); } };
};
