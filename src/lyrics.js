// Lyrics that follow the song, from LRCLIB (free, open lyrics database; no key).
// Fetched only when the lyrics view or pill lyrics is turned on, once per track, and cached.
const { ipcMain, net } = require('electron');

function clean(s) {
  return String(s || '')
    .replace(/\s*[([][^)\]]*(official|video|audio|lyrics?|visualizer|4k|hd|mv|m\/v|remaster(ed)?|live|explicit)[^)\]]*[)\]]/gi, '')
    .replace(/\s*\|.*$/, '')
    .replace(/\s+(ft\.?|feat\.?)\s.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// YouTube-style "Artist - Title" when the reported artist is just a channel name
function guess(title, artist) {
  let t = clean(title), a = clean(artist).replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
  const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(t);
  if (m && (!a || /official|records|music|channel|vevo|tv$/i.test(artist) || m[1].toLowerCase().includes(a.toLowerCase()) || a.toLowerCase().includes(m[1].toLowerCase()))) { a = m[1]; t = m[2]; }
  return { title: t, artist: a };
}

function parseLRC(lrc) {
  const lines = [];
  for (const raw of String(lrc || '').split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!stamps.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) lines.push({ t: +s[1] * 60 + +s[2], text });
  }
  return lines.sort((a, b) => a.t - b.t);
}

module.exports = function lyrics(ctx) {
  const cache = new Map();
  let wantKey = '';

  async function getJSON(url) {
    const r = await net.fetch(url, { headers: { 'User-Agent': 'Notcher/1.0 (https://github.com/ContribOS/Notcher)' } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  async function lookup(m) {
    const g = guess(m.title, m.artist);
    const key = `${g.artist}|${g.title}`.toLowerCase();
    if (cache.has(key)) return { key, ...cache.get(key) };
    let hit = null;
    try {
      const q = new URLSearchParams({ track_name: g.title, artist_name: g.artist });
      if (m.album) q.set('album_name', clean(m.album));
      if (m.duration > 0) q.set('duration', String(Math.round(m.duration)));
      if (g.artist) hit = await getJSON('https://lrclib.net/api/get?' + q);
      if (!hit || (!hit.syncedLyrics && !hit.plainLyrics)) {
        const list = await getJSON('https://lrclib.net/api/search?' + new URLSearchParams(g.artist ? { track_name: g.title, artist_name: g.artist } : { q: g.title }));
        if (Array.isArray(list) && list.length) {
          const near = (x) => (m.duration > 0 ? Math.abs((x.duration || 0) - m.duration) : 0);
          hit = list.filter((x) => x.syncedLyrics).sort((a, b) => near(a) - near(b))[0] || list[0];
        }
      }
    } catch (e) {
      return { key, error: 'Lyrics service unreachable' };
    }
    const res = hit
      ? { synced: parseLRC(hit.syncedLyrics), plain: hit.syncedLyrics ? '' : String(hit.plainLyrics || ''), instrumental: !!hit.instrumental, source: 'LRCLIB' }
      : { synced: [], plain: '', notFound: true };
    cache.set(key, res);
    if (cache.size > 60) cache.delete(cache.keys().next().value);
    return { key, ...res };
  }

  async function forMedia(m) {
    if (!m || !m.active || !m.title) return null;
    const res = await lookup(m);
    return res;
  }

  // push lyrics when the track changes, if the user turned lyrics on
  ctx.onHelper('media', async (m) => {
    const on = ctx.settings.lyrics && (ctx.settings.lyrics.view || ctx.settings.lyrics.pill);
    if (!on || !m.active || !m.title) return;
    const key = `${m.title}|${m.artist}`;
    if (key === wantKey) return;
    wantKey = key;
    const res = await forMedia(m);
    if (wantKey === key) ctx.send('lyrics', { track: key, ...res });
  });

  ipcMain.handle('lyrics-get', async () => {
    const m = ctx.helperState.media;
    if (!m || !m.active) return null;
    wantKey = `${m.title}|${m.artist}`;
    return { track: wantKey, ...(await forMedia(m)) };
  });

  return { _test: { guess, parseLRC } };
};
module.exports.guess = guess;
module.exports.parseLRC = parseLRC;
