// AI agent status: Claude Code, Codex, Gemini CLI, Antigravity, Hermes, Cursor agent.
//  - "running" comes from a process scan done by the Windows helper.
//  - "working / needs input / done" comes from hooks: the agent POSTs to http://127.0.0.1:<port>/hook/<agent>.
//    Claude Code: hooks in ~/.claude/settings.json.  Codex: `notify` in ~/.codex/config.toml.
const { ipcMain, Notification } = require('electron');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KNOWN = {
  claude: 'Claude Code',
  codex: 'Codex',
  gemini: 'Gemini CLI',
  antigravity: 'Antigravity',
  hermes: 'Hermes',
  cursor: 'Cursor Agent',
};

module.exports = function agents(ctx) {
  const state = {};   // id -> { id, name, running, state, message, project, at }
  for (const [id, name] of Object.entries(KNOWN)) state[id] = { id, name, running: 0, state: 'off', message: '', project: '', at: 0 };
  let server = null;
  let scanTimer = null;

  const port = () => Number(ctx.settings.agents.port) || 47823;
  const hookUrl = (id) => `http://127.0.0.1:${port()}/hook/${id}`;

  function publish() { ctx.send('agents', Object.values(state)); }

  function setState(id, patch, alert) {
    if (!state[id]) state[id] = { id, name: id.charAt(0).toUpperCase() + id.slice(1), running: 0, state: 'off', message: '', project: '', at: 0 };
    Object.assign(state[id], patch, { at: Date.now() });
    publish();
    if (alert && ctx.settings.agents.notify) {
      const a = state[id];
      ctx.send('agent-alert', { ...a, kind: alert });
      try {
        if (Notification.isSupported()) {
          new Notification({
            title: alert === 'input' ? `${a.name} needs you` : `${a.name} finished`,
            body: (a.message || (alert === 'input' ? 'Waiting for your input' : 'Task complete')) + (a.project ? ` · ${a.project}` : ''),
            icon: path.join(ctx.assets, 'icon.png'),
          }).show();
        }
      } catch { }
    }
  }

  // ---------------------------------------------------------------- hook endpoint
  function handleHook(id, body) {
    let j = {};
    try { j = body ? JSON.parse(body) : {}; } catch { j = { message: String(body).slice(0, 300) }; }
    const project = j.cwd ? String(j.cwd).split(/[\\/]/).filter(Boolean).pop() || '' : (j.project || '');
    const clip = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 160);

    if (id === 'claude') {
      const ev = j.hook_event_name || j.event || '';
      if (ev === 'UserPromptSubmit' || ev === 'PreToolUse' || ev === 'PostToolUse' || ev === 'SubagentStart') {
        setState(id, { state: 'working', message: ev === 'UserPromptSubmit' ? 'Working…' : (j.tool_name ? `Using ${j.tool_name}` : 'Working…'), project });
      } else if (ev === 'Notification') {
        setState(id, { state: 'input', message: clip(j.message) || 'Waiting for your input', project }, 'input');
      } else if (ev === 'Stop' || ev === 'SubagentStop') {
        setState(id, { state: 'done', message: 'Finished — your turn', project }, ev === 'Stop' ? 'done' : null);
      } else if (ev === 'SessionEnd') {
        setState(id, { state: state[id].running ? 'idle' : 'off', message: '', project });
      } else if (ev === 'SessionStart') {
        setState(id, { state: 'idle', message: '', project });
      }
      return;
    }
    if (id === 'codex') {
      // Codex `notify` sends {"type":"agent-turn-complete","last-assistant-message":...,"cwd":...}
      if (j.type === 'agent-turn-complete') setState(id, { state: 'done', message: clip(j['last-assistant-message']) || 'Turn complete', project }, 'done');
      else if (j.type) setState(id, { state: 'working', message: clip(j.type), project });
      return;
    }
    // Generic: {"state":"working|input|done|idle","message":"..."}
    const st = ['working', 'input', 'done', 'idle'].includes(j.state) ? j.state : 'done';
    setState(id, { state: st, message: clip(j.message), project }, st === 'input' ? 'input' : st === 'done' ? 'done' : null);
  }

  function startServer() {
    if (server || !ctx.settings.agents.enabled) return;
    server = http.createServer((req, res) => {
      const m = /^\/hook\/([a-z0-9-]{1,24})\/?$/i.exec(req.url.split('?')[0]);
      if (req.method !== 'POST' || !m) { res.writeHead(404); res.end(); return; }
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (c) => { body += c; if (body.length > 65536) req.destroy(); });
      req.on('end', () => {
        try { handleHook(m[1].toLowerCase(), body); } catch (e) { console.error('hook', e); }
        res.writeHead(204); res.end();
      });
    });
    server.on('error', (e) => { console.error('agents server', e.message); ctx.send('agents-error', `Port ${port()} is busy: ${e.message}`); server = null; });
    server.listen(port(), '127.0.0.1');
  }
  function stopServer() { if (server) { server.close(); server = null; } }

  // ---------------------------------------------------------------- process scan (via helper)
  ctx.onHelper('agents', (msg) => {
    const running = msg.running || {};
    for (const id of Object.keys(KNOWN)) {
      const n = Number(running[id] || 0);
      const s = state[id];
      if (n === s.running) continue;
      s.running = n;
      if (n === 0) { s.state = 'off'; s.message = ''; }
      else if (s.state === 'off') s.state = 'idle';
    }
    publish();
  });
  function startScan() {
    clearInterval(scanTimer);
    if (!ctx.settings.agents.enabled) return;
    ctx.helperCmd('agents');
    scanTimer = setInterval(() => ctx.helperCmd('agents'), 20000);
  }
  ctx.onHelper('$ready', startScan);

  // ---------------------------------------------------------------- one-click setup
  const claudeSettings = path.join(os.homedir(), '.claude', 'settings.json');
  const codexConfig = path.join(os.homedir(), '.codex', 'config.toml');
  const claudeCmd = () => `curl -s -m 2 -X POST -H "Content-Type: application/json" --data-binary @- ${hookUrl('claude')} || exit 0`;
  const CLAUDE_EVENTS = ['UserPromptSubmit', 'Notification', 'Stop', 'SessionEnd'];
  const isOurs = (h) => h && typeof h.command === 'string' && h.command.includes('/hook/claude') && h.command.includes('127.0.0.1');

  function claudeStatus() {
    try {
      const j = JSON.parse(fs.readFileSync(claudeSettings, 'utf8'));
      const hooks = j.hooks || {};
      return CLAUDE_EVENTS.every((ev) => (hooks[ev] || []).some((g) => (g.hooks || []).some(isOurs)));
    } catch { return false; }
  }

  function installClaude() {
    let j = {};
    if (fs.existsSync(claudeSettings)) {
      const raw = fs.readFileSync(claudeSettings, 'utf8');
      try { j = raw.trim() ? JSON.parse(raw) : {}; } catch { throw new Error(`${claudeSettings} isn't valid JSON, so it wasn't changed. Fix it or add the hooks by hand.`); }
      fs.writeFileSync(claudeSettings + '.notch-backup', raw);
    } else {
      fs.mkdirSync(path.dirname(claudeSettings), { recursive: true });
    }
    j.hooks = j.hooks || {};
    for (const ev of CLAUDE_EVENTS) {
      const groups = (j.hooks[ev] || []).map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !isOurs(h)) })).filter((g) => g.hooks.length);
      groups.push({ hooks: [{ type: 'command', command: claudeCmd(), timeout: 5 }] });
      j.hooks[ev] = groups;
    }
    fs.writeFileSync(claudeSettings, JSON.stringify(j, null, 2));
    return { ok: true, file: claudeSettings };
  }

  function uninstallClaude() {
    if (!fs.existsSync(claudeSettings)) return { ok: true };
    const j = JSON.parse(fs.readFileSync(claudeSettings, 'utf8'));
    for (const ev of Object.keys(j.hooks || {})) {
      j.hooks[ev] = j.hooks[ev].map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !isOurs(h)) })).filter((g) => g.hooks.length);
      if (!j.hooks[ev].length) delete j.hooks[ev];
    }
    if (j.hooks && !Object.keys(j.hooks).length) delete j.hooks;
    fs.writeFileSync(claudeSettings, JSON.stringify(j, null, 2));
    return { ok: true };
  }

  const codexLine = () => `notify = ["curl", "-s", "-m", "2", "-X", "POST", "-H", "Content-Type: application/json", "${hookUrl('codex')}", "-d"]`;
  function codexStatus() {
    try { return fs.readFileSync(codexConfig, 'utf8').includes('/hook/codex'); } catch { return false; }
  }
  function installCodex() {
    let raw = '';
    if (fs.existsSync(codexConfig)) raw = fs.readFileSync(codexConfig, 'utf8');
    if (raw.includes('/hook/codex')) return { ok: true, file: codexConfig };
    // `notify` must be a top-level key (before any [table]); don't clobber an existing one
    const top = raw.split(/^\s*\[/m)[0];
    if (/^\s*notify\s*=/m.test(top)) throw new Error(`Codex already has a "notify" setting in ${codexConfig}. Replace it with the line shown under "Manual setup".`);
    fs.mkdirSync(path.dirname(codexConfig), { recursive: true });
    if (raw) fs.writeFileSync(codexConfig + '.notch-backup', raw);
    fs.writeFileSync(codexConfig, `# Notcher: tell the island when Codex finishes a turn\n${codexLine()}\n\n${raw}`);
    return { ok: true, file: codexConfig };
  }
  function uninstallCodex() {
    if (!fs.existsSync(codexConfig)) return { ok: true };
    const raw = fs.readFileSync(codexConfig, 'utf8');
    const out = raw.split(/\r?\n/).filter((l) => !l.includes('/hook/codex') && !/^# Notch(?: Island|er): tell the island/.test(l)).join('\n').replace(/^\n+/, '');
    fs.writeFileSync(codexConfig, out);
    return { ok: true };
  }

  function info() {
    return {
      agents: Object.values(state),
      port: port(),
      listening: !!server,
      claude: { connected: claudeStatus(), file: claudeSettings, command: claudeCmd() },
      codex: { connected: codexStatus(), file: codexConfig, line: codexLine() },
      generic: `curl -X POST ${hookUrl('my-agent')} -H "Content-Type: application/json" -d "{\\"state\\":\\"input\\",\\"message\\":\\"Needs review\\"}"`,
    };
  }

  const wrap = (fn) => () => { try { const r = fn(); return { ...r, info: info() }; } catch (e) { return { ok: false, error: e.message, info: info() }; } };
  ipcMain.handle('agents-info', info);
  ipcMain.handle('agents-install-claude', wrap(installClaude));
  ipcMain.handle('agents-uninstall-claude', wrap(uninstallClaude));
  ipcMain.handle('agents-install-codex', wrap(installCodex));
  ipcMain.handle('agents-uninstall-codex', wrap(uninstallCodex));
  ipcMain.handle('agents-clear', (_e, id) => { if (state[id]) { state[id].state = state[id].running ? 'idle' : 'off'; state[id].message = ''; publish(); } });

  startServer();

  return {
    onSettings(s, prev) {
      if (!prev || s.agents.enabled !== prev.agents.enabled || s.agents.port !== prev.agents.port) {
        stopServer(); startServer(); startScan();
      }
    },
    dispose() { stopServer(); clearInterval(scanTimer); },
    state,
  };
};
