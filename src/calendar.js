// Calendar: your own events + read-only ICS feeds (Google Calendar "secret address in iCal format",
// Outlook "publish calendar" ICS link, iCloud public calendars, etc.). Alerts before events start.
const { ipcMain, net, Notification } = require('electron');
const path = require('path');

// Windows time zone names used by Outlook/Exchange ICS files -> IANA
const WINTZ = {
  'India Standard Time': 'Asia/Kolkata', 'Pacific Standard Time': 'America/Los_Angeles', 'Mountain Standard Time': 'America/Denver',
  'Central Standard Time': 'America/Chicago', 'Eastern Standard Time': 'America/New_York', 'GMT Standard Time': 'Europe/London',
  'Greenwich Standard Time': 'Atlantic/Reykjavik', 'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris',
  'Central Europe Standard Time': 'Europe/Budapest', 'Singapore Standard Time': 'Asia/Singapore', 'Tokyo Standard Time': 'Asia/Tokyo',
  'China Standard Time': 'Asia/Shanghai', 'AUS Eastern Standard Time': 'Australia/Sydney', 'Arabian Standard Time': 'Asia/Dubai',
  'Nepal Standard Time': 'Asia/Kathmandu', 'Bangladesh Standard Time': 'Asia/Dhaka', 'SE Asia Standard Time': 'Asia/Bangkok',
  'UTC': 'UTC', 'Coordinated Universal Time': 'UTC',
};

function tzOffsetMs(utcMs, tz) {
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return asUtc - utcMs;
  } catch { return null; }
}
function zonedToUtc(y, mo, d, h, mi, s, tz) {
  const guess = Date.UTC(y, mo, d, h, mi, s);
  const off = tzOffsetMs(guess, tz);
  if (off === null) return new Date(y, mo, d, h, mi, s).getTime(); // unknown zone: treat as local
  const first = guess - off;
  const off2 = tzOffsetMs(first, tz);
  return guess - (off2 ?? off);
}

// "20261208T093000Z" | "20261208T093000" (+TZID) | "20261208" (all day)
function parseDate(value, params) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [_, y, mo, d, h, mi, s, z] = m;
  if (h === undefined || params.VALUE === 'DATE') return { ms: new Date(+y, +mo - 1, +d).getTime(), allDay: true };
  if (z) return { ms: Date.UTC(+y, +mo - 1, +d, +h, +mi, +s), allDay: false };
  if (params.TZID) {
    const tz = WINTZ[params.TZID.replace(/^"|"$/g, '')] || params.TZID.replace(/^"|"$/g, '');
    return { ms: zonedToUtc(+y, +mo - 1, +d, +h, +mi, +s, tz), allDay: false };
  }
  return { ms: new Date(+y, +mo - 1, +d, +h, +mi, +s).getTime(), allDay: false };
}

function parseDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v || '');
  if (!m) return 0;
  const ms = (((+m[2] || 0) * 7 + (+m[3] || 0)) * 86400 + (+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) * 1000;
  return m[1] === '-' ? -ms : ms;
}

const unescapeText = (t) => String(t || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');

function parseICS(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const events = [];
  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = { exdates: [] }; continue; }
    if (line === 'END:VEVENT') { if (cur) events.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const head = line.slice(0, i), value = line.slice(i + 1);
    const [name, ...ps] = head.split(';');
    const params = Object.fromEntries(ps.map((p) => { const j = p.indexOf('='); return [p.slice(0, j).toUpperCase(), p.slice(j + 1)]; }));
    switch (name.toUpperCase()) {
      case 'UID': cur.uid = value; break;
      case 'SUMMARY': cur.title = unescapeText(value); break;
      case 'LOCATION': cur.location = unescapeText(value); break;
      case 'DESCRIPTION': cur.description = unescapeText(value).slice(0, 2000); break;
      case 'STATUS': cur.status = value.toUpperCase(); break;
      case 'DTSTART': cur.start = parseDate(value, params); break;
      case 'DTEND': cur.end = parseDate(value, params); break;
      case 'DURATION': cur.duration = parseDuration(value); break;
      case 'RRULE': cur.rrule = Object.fromEntries(value.split(';').map((kv) => kv.split('='))); break;
      case 'RECURRENCE-ID': cur.recurrenceId = parseDate(value, params); break;
      case 'EXDATE': value.split(',').forEach((v) => { const d = parseDate(v, params); if (d) cur.exdates.push(d.ms); }); break;
    }
  }
  return events.filter((e) => e.start && e.status !== 'CANCELLED');
}

const DAYS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

// Expand a recurring event into occurrences between from..to (ms). Iterates in local wall-clock time.
function expand(ev, from, to) {
  const dur = ev.end ? ev.end.ms - ev.start.ms : (ev.duration || (ev.start.allDay ? 86400000 : 3600000));
  const occ = [];
  const push = (ms) => { if (ms + dur >= from && ms <= to && !ev.exdates.includes(ms)) occ.push({ start: ms, end: ms + dur }); };
  const r = ev.rrule;
  if (!r) { push(ev.start.ms); return occ; }
  const freq = r.FREQ, interval = Math.max(1, +r.INTERVAL || 1);
  const count = r.COUNT ? +r.COUNT : Infinity;
  const until = r.UNTIL ? (parseDate(r.UNTIL, {}) || {}).ms : Infinity;
  const byday = r.BYDAY ? r.BYDAY.split(',').map((d) => { const m = /^([+-]?\d+)?(\w\w)$/.exec(d); return m ? { n: m[1] ? +m[1] : 0, wd: DAYS[m[2]] } : null; }).filter(Boolean) : null;
  const bymonthday = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null;
  const s = new Date(ev.start.ms);
  let n = 0, guard = 0;
  const emit = (d) => { const ms = d.getTime(); if (ms < ev.start.ms) return true; if (ms > until || n >= count) return false; n++; push(ms); return ms <= to; };

  if (freq === 'DAILY') {
    for (let d = new Date(s); guard++ < 5000; d.setDate(d.getDate() + interval)) {
      if (byday && !byday.some((b) => b.wd === d.getDay())) continue;
      if (!emit(new Date(d))) break;
    }
  } else if (freq === 'WEEKLY') {
    const days = byday ? byday.map((b) => b.wd).sort() : [s.getDay()];
    const weekStart = new Date(s); weekStart.setDate(s.getDate() - s.getDay());
    outer: for (let w = new Date(weekStart); guard++ < 3000; w.setDate(w.getDate() + 7 * interval)) {
      for (const wd of days) {
        const d = new Date(w); d.setDate(w.getDate() + wd); d.setHours(s.getHours(), s.getMinutes(), s.getSeconds(), 0);
        if (!emit(d)) break outer;
      }
    }
  } else if (freq === 'MONTHLY') {
    outer: for (let m = new Date(s.getFullYear(), s.getMonth(), 1); guard++ < 1200; m.setMonth(m.getMonth() + interval)) {
      const cands = [];
      const dim = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      if (byday) {
        for (const b of byday) {
          const all = [];
          for (let day = 1; day <= dim; day++) if (new Date(m.getFullYear(), m.getMonth(), day).getDay() === b.wd) all.push(day);
          if (b.n > 0) { if (all[b.n - 1]) cands.push(all[b.n - 1]); } else if (b.n < 0) { if (all[all.length + b.n]) cands.push(all[all.length + b.n]); } else cands.push(...all);
        }
      } else for (const md of (bymonthday || [s.getDate()])) { const day = md < 0 ? dim + md + 1 : md; if (day >= 1 && day <= dim) cands.push(day); }
      for (const day of cands.sort((a, b) => a - b)) {
        if (!emit(new Date(m.getFullYear(), m.getMonth(), day, s.getHours(), s.getMinutes(), s.getSeconds()))) break outer;
      }
    }
  } else if (freq === 'YEARLY') {
    for (let y = s.getFullYear(); guard++ < 200; y += interval) {
      if (!emit(new Date(y, s.getMonth(), s.getDate(), s.getHours(), s.getMinutes(), s.getSeconds()))) break;
    }
  } else push(ev.start.ms);
  return occ;
}

module.exports = function calendar(ctx) {
  const feedEvents = new Map(); // feedId -> parsed events
  const feedErrors = {};
  const notified = new Set();
  let timer = null, alertTimer = null;

  const S = () => ctx.settings.calendar;
  if (!Array.isArray(ctx.data.events)) ctx.data.events = [];

  async function fetchFeed(f) {
    try {
      const url = f.url.trim().replace(/^webcal:\/\//i, 'https://');
      const r = await net.fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const text = await r.text();
      if (!/BEGIN:VCALENDAR/.test(text)) throw new Error("That link isn't an iCal (.ics) calendar.");
      feedEvents.set(f.id, parseICS(text));
      delete feedErrors[f.id];
    } catch (e) { feedErrors[f.id] = e.message; }
  }
  async function refresh() {
    await Promise.all((S().feeds || []).map(fetchFeed));
    for (const id of [...feedEvents.keys()]) if (!(S().feeds || []).some((f) => f.id === id)) feedEvents.delete(id);
    ctx.send('calendar-changed', { errors: feedErrors });
  }

  function range(from, to) {
    const out = [];
    for (const f of S().feeds || []) {
      const evs = feedEvents.get(f.id) || [];
      const overrides = new Map();
      for (const e of evs) if (e.recurrenceId) overrides.set(e.uid + '|' + e.recurrenceId.ms, true);
      for (const e of evs) {
        for (const o of expand(e, from, to)) {
          if (!e.recurrenceId && e.rrule && overrides.has(e.uid + '|' + o.start)) continue;
          out.push({ id: `${f.id}:${e.uid}:${o.start}`, title: e.title || '(No title)', location: e.location || '', start: o.start, end: o.end, allDay: e.start.allDay, color: f.color, source: f.name, readOnly: true });
        }
      }
    }
    for (const e of ctx.data.events) {
      const ev = { start: { ms: e.start, allDay: !!e.allDay }, end: { ms: e.end }, exdates: [], rrule: e.repeat && e.repeat !== 'none' ? { FREQ: e.repeat.toUpperCase() } : null };
      for (const o of expand(ev, from, to)) out.push({ id: `local:${e.id}:${o.start}`, localId: e.id, title: e.title, location: e.location || '', start: o.start, end: o.end, allDay: !!e.allDay, color: e.color || ctx.settings.accent, source: 'My events', repeat: e.repeat });
    }
    return out.sort((a, b) => a.start - b.start);
  }

  function upcoming(hours = 24) { const now = Date.now(); return range(now - 3 * 3600000, now + hours * 3600000).filter((e) => e.end > now && !e.allDay); }

  function checkAlerts() {
    const lead = (Number(S().remind) || 10) * 60000;
    const now = Date.now();
    for (const e of upcoming(2)) {
      if (e.start - now <= lead && e.start - now > -60000 && !notified.has(e.id)) {
        notified.add(e.id);
        ctx.send('calendar-alert', e);
        try {
          if (Notification.isSupported()) new Notification({ title: e.title, body: `${new Date(e.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${e.location ? ' · ' + e.location : ''}`, icon: path.join(ctx.assets, 'icon.png') }).show();
        } catch { }
      }
    }
    ctx.send('calendar-next', upcoming(12)[0] || null);
  }

  ipcMain.handle('cal-range', (_e, { from, to }) => ({ events: range(from, to), errors: feedErrors, feeds: S().feeds || [] }));
  ipcMain.handle('cal-upcoming', (_e, h) => upcoming(h || 24));
  ipcMain.handle('cal-add', (_e, ev) => {
    const start = Number(ev.start), end = Number(ev.end) > start ? Number(ev.end) : start + 3600000;
    ctx.data.events.push({ id: ctx.uid(), title: String(ev.title || 'Event').slice(0, 200), location: String(ev.location || '').slice(0, 200), start, end, allDay: !!ev.allDay, repeat: ['daily', 'weekly', 'monthly', 'yearly'].includes(ev.repeat) ? ev.repeat : 'none', color: ev.color || '' });
    ctx.save(); ctx.send('calendar-changed', { errors: feedErrors }); checkAlerts();
    return true;
  });
  ipcMain.handle('cal-delete', (_e, id) => { ctx.data.events = ctx.data.events.filter((x) => x.id !== id); ctx.save(); ctx.send('calendar-changed', { errors: feedErrors }); return true; });
  ipcMain.handle('cal-feed-add', async (_e, { url, name, color }) => {
    const feeds = [...(S().feeds || []), { id: ctx.uid(), url: String(url).trim(), name: String(name || 'Calendar').slice(0, 40), color: color || '#60a5fa' }];
    ctx.data.settings.calendar = { ...S(), feeds }; ctx.save();
    await refresh();
    const f = feeds[feeds.length - 1];
    return { ok: !feedErrors[f.id], error: feedErrors[f.id], count: (feedEvents.get(f.id) || []).length };
  });
  ipcMain.handle('cal-feed-remove', async (_e, id) => { ctx.data.settings.calendar = { ...S(), feeds: (S().feeds || []).filter((f) => f.id !== id) }; ctx.save(); await refresh(); return true; });
  ipcMain.handle('cal-refresh', async () => { await refresh(); return feedErrors; });

  refresh().then(checkAlerts);
  timer = setInterval(refresh, 15 * 60000);
  alertTimer = setInterval(checkAlerts, 30000);

  return { range, upcoming, dispose() { clearInterval(timer); clearInterval(alertTimer); }, _test: { parseICS, expand } };
};
module.exports.parseICS = parseICS;
module.exports.expand = expand;
