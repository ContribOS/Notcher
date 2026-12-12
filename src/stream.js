// Stream tools: Twitch + YouTube live chat in a movable drawer, and an OBS recording/streaming indicator.
//  - Twitch: read-only anonymous chat (no login or key needed).
//  - YouTube: needs a YouTube Data API key (free from Google Cloud) and the live video's URL/ID or channel ID.
//  - OBS: obs-websocket v5 (built into OBS 28+; Tools > WebSocket Server Settings).
const { BrowserWindow, ipcMain, net, screen } = require('electron');
const path = require('path');
const crypto = require('crypto');
const WebSocket = require('ws');

module.exports = function stream(ctx) {
  const S = () => ctx.settings.stream;
  const messages = [];          // last 200 chat messages from all sources
  const status = {
    twitch: { state: 'off', channel: '' },
    youtube: { state: 'off', title: '', error: '' },
    obs: { state: 'off', recording: false, recSince: 0, recPaused: false, streaming: false, streamSince: 0, error: '' },
  };
  let drawer = null;
  let quitting = false;

  function publish() {
    ctx.send('stream-status', status);
    if (drawer) drawer.webContents.send('stream-status', status);
  }
  function pushMessage(m) {
    messages.push(m);
    if (messages.length > 200) messages.shift();
    ctx.send('chat-message', m);
    if (drawer) drawer.webContents.send('chat-message', m);
  }

  // ---------------------------------------------------------------- Twitch (anonymous IRC over WebSocket)
  let tw = null, twRetry = null, twBackoff = 2000;
  function twitchConnect() {
    twitchDisconnect();
    const ch = (S().twitch || '').trim().toLowerCase().replace(/^#|^https?:\/\/(www\.)?twitch\.tv\//, '').replace(/\/.*$/, '');
    if (!ch) return;
    status.twitch = { state: 'connecting', channel: ch };
    publish();
    tw = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    tw.on('open', () => {
      tw.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      tw.send('PASS SCHMOOPIIE');
      tw.send('NICK justinfan' + Math.floor(10000 + Math.random() * 80000));
      tw.send('JOIN #' + ch);
    });
    tw.on('message', (buf) => {
      for (const line of String(buf).split('\r\n')) {
        if (!line) continue;
        if (line.startsWith('PING')) { tw.send('PONG :tmi.twitch.tv'); continue; }
        if (/ 366 /.test(line) || / ROOMSTATE /.test(line)) { status.twitch.state = 'live'; twBackoff = 2000; publish(); }
        const m = /^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\S+ :(.*)$/.exec(line);
        if (!m) continue;
        const tags = Object.fromEntries((m[1] || '').split(';').map((kv) => kv.split('=')));
        pushMessage({
          id: tags.id || crypto.randomUUID(), src: 'twitch', at: Date.now(),
          user: (tags['display-name'] || m[2]).replace(/\\s/g, ' '), color: tags.color || '',
          mod: tags.mod === '1', sub: tags.subscriber === '1', text: m[3].replace(/^\u0001ACTION (.*)\u0001$/, '$1'),
        });
      }
    });
    tw.on('close', () => {
      if (!tw) return;
      tw = null;
      status.twitch.state = 'reconnecting'; publish();
      twRetry = setTimeout(twitchConnect, twBackoff);
      twBackoff = Math.min(60000, twBackoff * 2);
    });
    tw.on('error', () => { });
  }
  function twitchDisconnect() {
    clearTimeout(twRetry);
    if (tw) { const s = tw; tw = null; try { s.close(); } catch { } }
    status.twitch = { state: 'off', channel: '' };
  }

  // ---------------------------------------------------------------- YouTube (Data API v3 polling)
  let yt = { chatId: null, page: null, timer: null, run: 0 };
  async function ytGet(url) {
    const r = await net.fetch(url);
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
    return j;
  }
  function parseVideoId(s) {
    const m = /(?:v=|youtu\.be\/|\/live\/|\/shorts\/)([\w-]{11})/.exec(s);
    if (m) return m[1];
    return /^[\w-]{11}$/.test(s) ? s : null;
  }
  async function youtubeConnect() {
    youtubeDisconnect();
    const key = (S().youtubeKey || '').trim();
    const input = (S().youtube || '').trim();
    if (!key || !input) return;
    const run = ++yt.run;
    status.youtube = { state: 'connecting', title: '', error: '' };
    publish();
    try {
      let vid = parseVideoId(input);
      if (!vid) {
        const chan = (/channel\/(UC[\w-]{22})/.exec(input) || [])[1] || (/^UC[\w-]{22}$/.test(input) ? input : null);
        if (!chan) throw new Error('Use a live video link or a channel ID that starts with UC.');
        const s = await ytGet(`https://www.googleapis.com/youtube/v3/search?part=id&channelId=${chan}&eventType=live&type=video&maxResults=1&key=${encodeURIComponent(key)}`);
        vid = s.items && s.items[0] && s.items[0].id.videoId;
        if (!vid) throw new Error('That channel is not live right now.');
      }
      const v = await ytGet(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails,snippet&id=${vid}&key=${encodeURIComponent(key)}`);
      const item = v.items && v.items[0];
      const chatId = item && item.liveStreamingDetails && item.liveStreamingDetails.activeLiveChatId;
      if (!chatId) throw new Error('No active live chat on that video.');
      if (run !== yt.run) return;
      yt.chatId = chatId; yt.page = null;
      status.youtube = { state: 'live', title: item.snippet.title, error: '' };
      publish();
      pollYouTube(run, key, true);
    } catch (e) {
      status.youtube = { state: 'error', title: '', error: e.message };
      publish();
    }
  }
  async function pollYouTube(run, key, first) {
    if (run !== yt.run || !yt.chatId) return;
    let wait = 8000;
    try {
      const j = await ytGet(`https://www.googleapis.com/youtube/v3/liveChat/messages?liveChatId=${yt.chatId}&part=snippet,authorDetails&maxResults=200${yt.page ? '&pageToken=' + yt.page : ''}&key=${encodeURIComponent(key)}`);
      yt.page = j.nextPageToken;
      wait = Math.max(6000, j.pollingIntervalMillis || 6000); // stay well inside the daily API quota
      const items = first ? (j.items || []).slice(-20) : (j.items || []);
      for (const it of items) {
        const a = it.authorDetails || {}, sn = it.snippet || {};
        pushMessage({
          id: it.id, src: 'youtube', at: Date.parse(sn.publishedAt) || Date.now(), user: a.displayName || 'Viewer',
          color: '', mod: !!a.isChatModerator, sub: !!a.isChatSponsor, owner: !!a.isChatOwner,
          text: sn.displayMessage || (sn.superChatDetails && `💰 ${sn.superChatDetails.amountDisplayString} ${sn.superChatDetails.userComment || ''}`) || '',
        });
      }
    } catch (e) {
      status.youtube = { ...status.youtube, state: 'error', error: e.message };
      publish();
      if (/ended|not found|forbidden|quota/i.test(e.message)) return;
      wait = 30000;
    }
    yt.timer = setTimeout(() => pollYouTube(run, key, false), wait);
  }
  function youtubeDisconnect() {
    yt.run++; clearTimeout(yt.timer); yt.chatId = null;
    status.youtube = { state: 'off', title: '', error: '' };
  }

  // ---------------------------------------------------------------- OBS (obs-websocket v5)
  let obs = null, obsRetry = null, obsReq = 0;
  function obsConnect() {
    obsDisconnect();
    const o = S().obs;
    if (!o.enabled) return;
    status.obs = { ...status.obs, state: 'connecting', error: '' };
    publish();
    let sock;
    try { sock = new WebSocket(`ws://${o.host || '127.0.0.1'}:${Number(o.port) || 4455}`); } catch (e) { status.obs.state = 'error'; status.obs.error = e.message; publish(); return; }
    obs = sock;
    const req = (requestType) => sock.send(JSON.stringify({ op: 6, d: { requestType, requestId: 'ni' + (++obsReq) + ':' + requestType } }));
    sock.on('message', (buf) => {
      let m; try { m = JSON.parse(buf); } catch { return; }
      if (m.op === 0) { // Hello
        const d = { rpcVersion: 1, eventSubscriptions: 1 << 6 }; // Outputs events
        if (m.d.authentication) {
          const { challenge, salt } = m.d.authentication;
          const secret = crypto.createHash('sha256').update((o.password || '') + salt).digest('base64');
          d.authentication = crypto.createHash('sha256').update(secret + challenge).digest('base64');
        }
        sock.send(JSON.stringify({ op: 1, d }));
      } else if (m.op === 2) { // Identified
        status.obs.state = 'connected'; publish();
        req('GetRecordStatus'); req('GetStreamStatus');
      } else if (m.op === 7) { // RequestResponse
        const r = m.d.responseData || {};
        const now = Date.now();
        if (/GetRecordStatus$/.test(m.d.requestId)) {
          status.obs.recording = !!r.outputActive; status.obs.recPaused = !!r.outputPaused;
          status.obs.recSince = r.outputActive ? now - (r.outputDuration || 0) : 0;
        }
        if (/GetStreamStatus$/.test(m.d.requestId)) {
          status.obs.streaming = !!r.outputActive;
          status.obs.streamSince = r.outputActive ? now - (r.outputDuration || 0) : 0;
        }
        publish();
      } else if (m.op === 5) { // Event
        const e = m.d.eventType, d = m.d.eventData || {};
        if (e === 'RecordStateChanged') {
          if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STARTED') { status.obs.recording = true; status.obs.recPaused = false; status.obs.recSince = Date.now(); ctx.send('stream-alert', { kind: 'rec-start' }); }
          else if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STOPPED') { status.obs.recording = false; status.obs.recSince = 0; ctx.send('stream-alert', { kind: 'rec-stop', path: d.outputPath }); }
          else if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_PAUSED') status.obs.recPaused = true;
          else if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_RESUMED') status.obs.recPaused = false;
          publish();
        } else if (e === 'StreamStateChanged') {
          if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STARTED') { status.obs.streaming = true; status.obs.streamSince = Date.now(); ctx.send('stream-alert', { kind: 'live-start' }); }
          else if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STOPPED') { status.obs.streaming = false; status.obs.streamSince = 0; ctx.send('stream-alert', { kind: 'live-stop' }); }
          publish();
        }
      }
    });
    sock.on('close', (code) => {
      if (obs !== sock) return;
      obs = null;
      status.obs = { ...status.obs, state: code === 4009 ? 'error' : 'waiting', error: code === 4009 ? 'Wrong OBS WebSocket password' : '', recording: false, streaming: false };
      publish();
      if (code !== 4009) obsRetry = setTimeout(obsConnect, 10000); // OBS may simply not be open yet
    });
    sock.on('error', () => { });
  }
  function obsDisconnect() {
    clearTimeout(obsRetry);
    if (obs) { const s = obs; obs = null; try { s.close(); } catch { } }
    status.obs = { state: 'off', recording: false, recSince: 0, recPaused: false, streaming: false, streamSince: 0, error: '' };
  }
  ipcMain.on('obs-toggle-record', () => {
    if (obs && obs.readyState === 1) obs.send(JSON.stringify({ op: 6, d: { requestType: 'ToggleRecord', requestId: 'ni' + (++obsReq) + ':ToggleRecord' } }));
  });

  // ---------------------------------------------------------------- chat drawer window
  function openDrawer() {
    if (drawer) { drawer.showInactive(); return; }
    const d = screen.getPrimaryDisplay().workArea;
    const b = S().drawerBounds || { width: 340, height: 520, x: d.x + d.width - 360, y: d.y + 80 };
    drawer = new BrowserWindow({
      ...b, minWidth: 260, minHeight: 240, frame: false, transparent: true, backgroundColor: '#00000000', skipTaskbar: true,
      alwaysOnTop: true, show: false, hasShadow: true, focusable: true, maximizable: false, fullscreenable: false,
      webPreferences: { preload: path.join(ctx.root, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    });
    drawer.setAlwaysOnTop(true, 'screen-saver');
    drawer.loadFile(path.join(ctx.root, 'renderer', 'chat.html'));
    drawer.once('ready-to-show', () => drawer.showInactive());
    const remember = () => { if (drawer) { ctx.data.settings.stream = { ...S(), drawerBounds: drawer.getBounds() }; ctx.save(); } };
    drawer.on('moved', remember); drawer.on('resized', remember);
    drawer.on('closed', () => { drawer = null; if (quitting) return; ctx.data.settings.stream = { ...S(), drawer: false }; ctx.save(); ctx.send('settings', ctx.settings); });
    ctx.data.settings.stream = { ...S(), drawer: true }; ctx.save();
  }
  function closeDrawer() { if (drawer) drawer.close(); }
  function toggleDrawer() { if (drawer) closeDrawer(); else openDrawer(); }

  ipcMain.handle('stream-status', () => status);
  ipcMain.handle('chat-history', () => messages);
  ipcMain.handle('stream-save', (_e, cfg) => {
    ctx.data.settings.stream = { ...S(), ...cfg, obs: { ...S().obs, ...(cfg.obs || {}) } };
    ctx.save();
    connectAll();
    return status;
  });
  ipcMain.on('chat-drawer', (_e, on) => (on === undefined ? toggleDrawer() : on ? openDrawer() : closeDrawer()));
  ipcMain.on('chat-clear', () => { messages.length = 0; if (drawer) drawer.webContents.send('chat-cleared'); ctx.send('chat-cleared'); });

  function connectAll() {
    if (S().twitch) twitchConnect(); else { twitchDisconnect(); }
    if (S().youtube && S().youtubeKey) youtubeConnect(); else youtubeDisconnect();
    if (S().obs.enabled) obsConnect(); else obsDisconnect();
    publish();
  }

  setTimeout(() => { connectAll(); if (S().drawer) openDrawer(); }, 1200);

  return {
    toggleDrawer,
    dispose() { quitting = true; twitchDisconnect(); youtubeDisconnect(); obsDisconnect(); if (drawer) drawer.destroy(); },
  };
};
