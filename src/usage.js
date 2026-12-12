// AI agent usage limits, read from the agents' own local logs (nothing is sent anywhere).
//  - Codex writes its real rate-limit status (percent used of the 5-hour and weekly windows, reset times)
//    into ~/.codex/sessions/**/rollout-*.jsonl, so we show exactly what Codex reports.
//  - Claude Code doesn't log its limit, so we total the tokens and messages in its current 5-hour usage
//    block and the last 7 days from ~/.claude/projects/**/*.jsonl, with the block's reset time.
const { ipcMain } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DAY = 86400000, H5 = 5 * 3600000;

function recentFiles(root, maxAgeMs, pattern, depth = 4) {
  const out = [];
  const cutoff = Date.now() - maxAgeMs;
  const walk = (dir, d) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (d > 0) walk(p, d - 1); }
      else if (pattern.test(e.name)) { try { const st = fs.statSync(p); if (st.mtimeMs >= cutoff) out.push({ p, m: st.mtimeMs, size: st.size }); } catch { } }
    }
  };
  walk(root, depth);
  return out.sort((a, b) => b.m - a.m);
}

function tail(file, bytes) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const start = Math.max(0, size - bytes);
    const buf = Buffer.alloc(size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    const text = buf.toString('utf8');
    return start > 0 ? text.slice(text.indexOf('\n') + 1) : text;
  } finally { fs.closeSync(fd); }
}

function findKey(obj, key, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 6) return null;
  if (obj[key] && typeof obj[key] === 'object') return obj[key];
  for (const v of Object.values(obj)) { const r = findKey(v, key, depth + 1); if (r) return r; }
  return null;
}

function codexUsage() {
  const root = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');
  const files = recentFiles(root, 8 * DAY, /^rollout-.*\.jsonl$/i, 4).slice(0, 6);
  for (const f of files) {
    let lines;
    try { lines = tail(f.p, 512 * 1024).split('\n'); } catch { continue; }
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!lines[i].includes('rate_limits')) continue;
      let j; try { j = JSON.parse(lines[i]); } catch { continue; }
      const rl = findKey(j, 'rate_limits');
      if (!rl) continue;
      const at = Date.parse(j.timestamp || '') || f.m;
      const win = (w) => {
        if (!w || typeof w.used_percent !== 'number') return null;
        const resetAt = w.resets_at ? (w.resets_at > 1e12 ? w.resets_at : w.resets_at * 1000) : (typeof w.resets_in_seconds === 'number' ? at + w.resets_in_seconds * 1000 : null);
        const expired = resetAt && resetAt < Date.now();
        return { usedPercent: expired ? 0 : Math.round(w.used_percent), windowMinutes: w.window_minutes || null, resetAt: expired ? null : resetAt };
      };
      return { found: true, at, primary: win(rl.primary), secondary: win(rl.secondary) };
    }
  }
  return { found: files.length > 0, at: null, primary: null, secondary: null };
}

function claudeUsage() {
  const roots = [path.join(os.homedir(), '.claude', 'projects'), path.join(os.homedir(), '.config', 'claude', 'projects')];
  if (process.env.CLAUDE_CONFIG_DIR) process.env.CLAUDE_CONFIG_DIR.split(',').forEach((d) => roots.unshift(path.join(d.trim(), 'projects')));
  const entries = [];
  const seen = new Set();
  let any = false;
  for (const root of roots) {
    for (const f of recentFiles(root, 7 * DAY + H5, /\.jsonl$/i, 2)) {
      any = true;
      let text;
      try { text = f.size > 40 * 1024 * 1024 ? tail(f.p, 40 * 1024 * 1024) : fs.readFileSync(f.p, 'utf8'); } catch { continue; }
      for (const line of text.split('\n')) {
        if (!line.includes('"usage"')) continue;
        let j; try { j = JSON.parse(line); } catch { continue; }
        const u = j.message && j.message.usage;
        const t = Date.parse(j.timestamp || '');
        if (!u || !t) continue;
        const id = (j.message.id || '') + ':' + (j.requestId || '');
        if (id !== ':' && seen.has(id)) continue; // streamed messages repeat; count each once
        seen.add(id);
        entries.push({ t, input: u.input_tokens || 0, output: u.output_tokens || 0, cache: (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) });
      }
    }
  }
  entries.sort((a, b) => a.t - b.t);
  // 5-hour blocks: a block starts at the hour of the first message after the previous block ended
  let block = null;
  for (const e of entries) {
    if (!block || e.t >= block.start + H5) {
      const s = new Date(e.t); s.setMinutes(0, 0, 0);
      block = { start: s.getTime(), input: 0, output: 0, cache: 0, messages: 0 };
    }
    block.input += e.input; block.output += e.output; block.cache += e.cache; block.messages++;
  }
  const active = block && Date.now() < block.start + H5 ? block : null;
  const week = entries.filter((e) => e.t >= Date.now() - 7 * DAY);
  return {
    found: any,
    block: active ? { ...active, resetAt: active.start + H5, total: active.input + active.output + active.cache } : null,
    week: { messages: week.length, input: week.reduce((s, e) => s + e.input, 0), output: week.reduce((s, e) => s + e.output, 0), total: week.reduce((s, e) => s + e.input + e.output + e.cache, 0) },
  };
}

module.exports = function usage(ctx) {
  let last = null, lastAt = 0;
  function compute(force) {
    if (!force && last && Date.now() - lastAt < 60000) return last;
    let codex, claude;
    try { codex = codexUsage(); } catch (e) { codex = { found: false, error: e.message }; }
    try { claude = claudeUsage(); } catch (e) { claude = { found: false, error: e.message }; }
    last = { codex, claude, at: Date.now() };
    lastAt = Date.now();
    return last;
  }
  ipcMain.handle('agents-usage', (_e, force) => compute(!!force));
  return { compute };
};
module.exports.claudeUsage = claudeUsage;
module.exports.codexUsage = codexUsage;
