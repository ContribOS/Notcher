// Phone deck: control the PC from a phone on the same Wi-Fi (trackpad, keyboard, media, volume, app launcher),
// plus "files to phone" from the shelf. No app to install: the phone opens a page served from this PC.
// Security: off by default; a phone needs the one-time key from the QR code AND your approval on the island,
// after which it gets its own device token. Files-to-phone only works while its QR code is on screen.
const { ipcMain } = require('electron');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');

const VK = {
  left: '25', up: '26', right: '27', down: '28', space: '20', enter: '0D', esc: '1B', bksp: '08', tab: '09', del: '2E',
  home: '24', end: '23', pgup: '21', pgdn: '22', f5: '74', f11: '7A', win: '5B',
  'alt-tab': '12,09', 'win-d': '5B,44', 'win-tab': '5B,09', 'alt-f4': '12,73', 'ctrl-c': '11,43', 'ctrl-v': '11,56', 'ctrl-z': '11,5A',
  'shift-f5': '10,74', 'vol-up': 'AF', 'vol-down': 'AE', f: '46', k: '4B', j: '4A', l: '4C', m: '4D',
  w: '57', a: '41', s: '53', d: '44', e: '45', q: '51', r: '52', b: '42', c: '43', shift: 'A0', ctrl: 'A2',
  '1': '31', '2': '32', '3': '33', '4': '34', 'ctrl-shift-tab': '11,10,09', 'ctrl-tab': '11,09',
};
// keys a phone may hold down (games); single keys only
const HOLDABLE = new Set(['w', 'a', 's', 'd', 'e', 'q', 'r', 'space', 'shift', 'ctrl', 'up', 'down', 'left', 'right', 'enter', 'esc', 'tab', '1', '2', '3', '4', 'f', 'c', 'b', 'm']);

module.exports = function deck(ctx) {
  const deckDir = path.join(ctx.root, 'deck');
  let server = null, wss = null;
  let pairKey = crypto.randomBytes(9).toString('base64url');
  let filesKey = null, filesTimer = null;
  const clients = new Set();
  const pending = new Map(); // requestId -> { ws, device }
  let move = { dx: 0, dy: 0, t: null };

  const S = () => ctx.settings.deck;
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

  function lanIPs() {
    const out = [];
    for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
      for (const a of addrs || []) {
        if (a.family !== 'IPv4' || a.internal) continue;
        if (/vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|docker/i.test(name)) continue;
        out.push(a.address);
      }
    }
    out.sort((a, b) => (/^192\.168\./.test(b) - /^192\.168\./.test(a)) || (/^10\./.test(b) - /^10\./.test(a)));
    return out;
  }
  const baseUrl = () => { const ip = lanIPs()[0]; return ip ? `http://${ip}:${S().port}` : null; };

  // ---------------------------------------------------------------- http
  const MIME = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  function serveStatic(res, file) {
    const p = path.join(deckDir, file);
    if (!p.startsWith(deckDir) || !fs.existsSync(p)) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(p).pipe(res);
  }

  function validDeviceToken(id, token) {
    const d = (S().devices || []).find((x) => x.id === id);
    return !!(d && token && d.tokenHash === sha(token));
  }
  const filesAllowed = (k) => !!filesKey && k === filesKey;

  async function filesPage(res, k) {
    const items = (await ctx.shelfPayload()).filter((f) => f.exists && !f.isDir);
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (b) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return b.toFixed(i ? 1 : 0) + ' ' + u[i]; };
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Files from PC</title>
<style>body{font-family:system-ui,sans-serif;background:#0b0b0d;color:#f4f4f5;margin:0;padding:20px}h1{font-size:20px}a{display:flex;justify-content:space-between;gap:12px;padding:14px 16px;margin:8px 0;background:#18181b;border-radius:14px;color:#f4f4f5;text-decoration:none}small{color:#8b8b94;white-space:nowrap}p{color:#8b8b94}</style>
<h1>Files from ${esc(os.hostname())}</h1>${items.length ? items.map((f, i) => `<a href="/file/${i}?k=${encodeURIComponent(k)}" download="${esc(f.name)}"><span>${esc(f.name)}</span><small>${fmt(f.size)}</small></a>`).join('') : '<p>The shelf has no files.</p>'}
<p>Links stop working when the QR code is closed on the PC.</p>`);
  }

  async function sendFile(res, i) {
    const items = (await ctx.shelfPayload()).filter((f) => f.exists && !f.isDir);
    const f = items[i];
    if (!f) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Length': f.size,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    });
    fs.createReadStream(f.path).pipe(res);
  }

  function onRequest(req, res) {
    const u = new URL(req.url, 'http://x');
    const p = u.pathname;
    if (p.startsWith('/files') || p.startsWith('/file/')) {
      if (!filesAllowed(u.searchParams.get('k'))) { res.writeHead(403, { 'Content-Type': 'text/plain' }); res.end('This link has expired. Show the QR code on the PC again.'); return; }
      if (p === '/files') return filesPage(res, u.searchParams.get('k'));
      const m = /^\/file\/(\d+)$/.exec(p);
      if (m) return sendFile(res, Number(m[1]));
    }
    if (!S().enabled) { res.writeHead(403, { 'Content-Type': 'text/plain' }); res.end('Phone deck is turned off on the PC.'); return; }
    if (p === '/' || p === '/index.html') return serveStatic(res, 'index.html');
    if (/^\/[\w.-]+\.(js|css|png|webmanifest|json)$/.test(p)) return serveStatic(res, p.slice(1));
    res.writeHead(404); res.end();
  }

  // ---------------------------------------------------------------- websocket (deck control)
  const sendTo = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const broadcast = (msg) => clients.forEach((ws) => sendTo(ws, msg));

  async function hello(ws) {
    const m = ctx.helperState.media || {};
    sendTo(ws, { t: 'hello', host: os.hostname() });
    sendTo(ws, { t: 'media', media: m });
    sendTo(ws, { t: 'audio', audio: ctx.helperState.audio || {} });
    const apps = ctx.modules.pinned ? await ctx.modules.pinned.list() : [];
    sendTo(ws, { t: 'apps', apps: apps.map((a) => ({ id: a.id, name: a.name, icon: a.icon })) });
  }

  function flushMove() {
    move.t = null;
    if (!move.dx && !move.dy) return;
    ctx.helperCmd(`mmove ${Math.round(move.dx)} ${Math.round(move.dy)}`);
    move.dx = 0; move.dy = 0;
  }

  function onCommand(ws, m) {
    switch (m.t) {
      case 'move':
        move.dx += Math.max(-400, Math.min(400, Number(m.dx) || 0));
        move.dy += Math.max(-400, Math.min(400, Number(m.dy) || 0));
        if (!move.t) move.t = setTimeout(flushMove, 12);
        break;
      case 'btn': ctx.helperCmd(`mbtn ${['l', 'r', 'm'].includes(m.b) ? m.b : 'l'} ${['down', 'up'].includes(m.a) ? m.a : 'click'}`); break;
      case 'scroll': ctx.helperCmd(`mscroll ${Math.round(Number(m.dy) || 0)} ${Math.round(Number(m.dx) || 0)}`); break;
      case 'key': if (VK[m.k]) ctx.helperCmd(`keys ${VK[m.k]}`); break;
      case 'kdown': if (HOLDABLE.has(m.k) && VK[m.k]) { ctx.helperCmd('kdown ' + VK[m.k]); (ws.held = ws.held || new Set()).add(m.k); } break;
      case 'kup': if (HOLDABLE.has(m.k) && VK[m.k]) { ctx.helperCmd('kup ' + VK[m.k]); if (ws.held) ws.held.delete(m.k); } break;
      case 'text': if (typeof m.s === 'string' && m.s.length <= 500) ctx.helperCmd('type ' + m.s.replace(/[\r\n]+/g, ' ')); break;
      case 'media': if (['toggle', 'next', 'prev'].includes(m.op)) ctx.helperCmd('media ' + m.op); break;
      case 'vol': ctx.helperCmd('setvol ' + Math.max(0, Math.min(1, Number(m.v) || 0)).toFixed(3)); break;
      case 'mute': ctx.helperCmd('togglemute'); break;
      case 'launch': if (ctx.modules.pinned) ctx.modules.pinned.launch(String(m.id)); break;
      case 'ping': sendTo(ws, { t: 'pong' }); break;
    }
  }

  function onConnection(ws, req) {
    const u = new URL(req.url, 'http://x');
    const id = (u.searchParams.get('d') || '').slice(0, 40);
    const name = (u.searchParams.get('n') || 'Phone').replace(/[^\w .'()-]/g, '').slice(0, 40) || 'Phone';
    const token = u.searchParams.get('t') || '';
    const key = u.searchParams.get('k') || '';
    if (!id) { ws.close(4000, 'missing device id'); return; }

    const accept = () => {
      ws.deviceId = id;
      clients.add(ws);
      ws.on('message', (buf) => { let m; try { m = JSON.parse(buf); } catch { return; } onCommand(ws, m); });
      ws.on('close', () => {
        // never leave a key stuck down if the phone disconnects mid-press
        if (ws.held) for (const k of ws.held) ctx.helperCmd('kup ' + VK[k]);
        clients.delete(ws); publishInfo();
      });
      const d = (S().devices || []).find((x) => x.id === id);
      if (d) { d.lastSeen = Date.now(); ctx.save(); }
      hello(ws);
      publishInfo();
    };

    if (validDeviceToken(id, token)) return accept();

    if (key !== pairKey) { sendTo(ws, { t: 'error', error: 'pair', message: 'Scan the QR code on your PC to pair this phone.' }); ws.close(4001, 'not paired'); return; }

    // New phone: ask on the island
    const reqId = crypto.randomBytes(6).toString('hex');
    pending.set(reqId, { ws, device: { id, name } });
    sendTo(ws, { t: 'waiting', message: 'Approve this phone on your PC…' });
    ctx.send('deck-pair', { reqId, name });
    const timeout = setTimeout(() => answer(reqId, false), 60000);
    ws.on('close', () => { clearTimeout(timeout); pending.delete(reqId); });
    pending.get(reqId).accept = () => {
      clearTimeout(timeout);
      const newToken = crypto.randomBytes(24).toString('base64url');
      const devices = (S().devices || []).filter((x) => x.id !== id);
      devices.push({ id, name, tokenHash: sha(newToken), added: Date.now(), lastSeen: Date.now() });
      ctx.data.settings.deck = { ...S(), devices };
      ctx.save();
      sendTo(ws, { t: 'paired', token: newToken });
      pairKey = crypto.randomBytes(9).toString('base64url'); // QR is single-use
      accept();
    };
  }

  function answer(reqId, allow) {
    const p = pending.get(reqId);
    if (!p) return;
    pending.delete(reqId);
    if (allow) p.accept();
    else { sendTo(p.ws, { t: 'error', error: 'denied', message: 'The PC declined this phone.' }); p.ws.close(4003, 'denied'); }
    publishInfo();
  }

  // ---------------------------------------------------------------- lifecycle
  const needServer = () => S().enabled || !!filesKey;
  function ensureServer() {
    if (needServer() && !server) {
      server = http.createServer(onRequest);
      wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
      wss.on('connection', (ws, req) => { if (!S().enabled) { ws.close(4002, 'off'); return; } onConnection(ws, req); });
      server.on('error', (e) => { ctx.send('deck-error', `Couldn't start on port ${S().port}: ${e.message}`); server = null; wss = null; });
      server.listen(S().port, '0.0.0.0');
    } else if (!needServer() && server) {
      clients.forEach((ws) => ws.close(4002, 'off'));
      wss.close(); server.close(); server = null; wss = null;
    }
  }

  async function info() {
    const url = baseUrl();
    const pairUrl = url ? `${url}/?k=${pairKey}` : null;
    return {
      enabled: !!S().enabled,
      running: !!server,
      url, pairUrl,
      qr: pairUrl && S().enabled ? await QRCode.toDataURL(pairUrl, { margin: 1, width: 220, color: { dark: '#000000', light: '#ffffff' } }) : null,
      ips: lanIPs(),
      connected: [...clients].map((c) => c.deviceId),
      devices: (S().devices || []).map(({ tokenHash, ...d }) => ({ ...d, online: [...clients].some((c) => c.deviceId === d.id) })),
    };
  }
  async function publishInfo() { ctx.send('deck-info', await info()); }

  ipcMain.handle('deck-info', info);
  ipcMain.handle('deck-enable', async (_e, on) => {
    ctx.data.settings.deck = { ...S(), enabled: !!on };
    ctx.save();
    if (on) pairKey = crypto.randomBytes(9).toString('base64url');
    ensureServer();
    return info();
  });
  ipcMain.handle('deck-new-code', async () => { pairKey = crypto.randomBytes(9).toString('base64url'); return info(); });
  ipcMain.handle('deck-answer', (_e, { reqId, allow }) => answer(reqId, allow));
  ipcMain.handle('deck-remove-device', async (_e, id) => {
    ctx.data.settings.deck = { ...S(), devices: (S().devices || []).filter((d) => d.id !== id) };
    ctx.save();
    clients.forEach((ws) => { if (ws.deviceId === id) ws.close(4004, 'removed'); });
    return info();
  });

  ipcMain.handle('files-share-start', async () => {
    filesKey = crypto.randomBytes(12).toString('base64url');
    clearTimeout(filesTimer);
    filesTimer = setTimeout(stopFiles, 10 * 60 * 1000); // safety: never longer than 10 minutes
    ensureServer();
    const url = baseUrl();
    if (!url) return { error: 'No Wi-Fi or network connection found.' };
    const link = `${url}/files?k=${filesKey}`;
    return { url: link, qr: await QRCode.toDataURL(link, { margin: 1, width: 220 }) };
  });
  function stopFiles() { filesKey = null; clearTimeout(filesTimer); ensureServer(); }
  ipcMain.handle('files-share-stop', stopFiles);

  // push live state to connected phones
  ctx.onHelper('media', (m) => {
    const media = { ...m, thumb: m.thumbChanged ? m.thumb : undefined };
    broadcast({ t: 'media', media });
  });
  ctx.onHelper('audio', (a) => broadcast({ t: 'audio', audio: a }));

  ensureServer();

  return {
    onPinned(items) { broadcast({ t: 'apps', apps: items.map((a) => ({ id: a.id, name: a.name, icon: a.icon })) }); },
    dispose() { try { clients.forEach((ws) => ws.close()); wss && wss.close(); server && server.close(); } catch { } },
  };
};
