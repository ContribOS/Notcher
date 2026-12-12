// Weather from Open-Meteo (free, no API key). Only the chosen city's coordinates are sent.
const { ipcMain, net } = require('electron');

module.exports = function weather(ctx) {
  let last = null;
  let timer = null;

  async function getJSON(url) {
    const r = await net.fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  async function search(q) {
    if (!q || q.trim().length < 2) return [];
    const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=6&language=en&format=json`);
    return (j.results || []).map((x) => ({ name: x.name, admin: x.admin1 || '', country: x.country || '', lat: x.latitude, lon: x.longitude }));
  }

  async function refresh() {
    const w = ctx.settings.weather;
    if (!w.enabled || w.lat == null) { last = null; ctx.send('weather', null); return null; }
    try {
      const unit = w.units === 'fahrenheit' ? 'fahrenheit' : 'celsius';
      const j = await getJSON(
        `https://api.open-meteo.com/v1/forecast?latitude=${w.lat}&longitude=${w.lon}` +
        '&current=temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m' +
        '&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max' +
        `&timezone=auto&forecast_days=5&temperature_unit=${unit}`);
      last = {
        place: w.city, units: unit, at: Date.now(),
        current: j.current, daily: j.daily,
      };
    } catch (e) {
      last = last ? { ...last, stale: true } : { error: String(e.message || e), place: w.city };
    }
    ctx.send('weather', last);
    return last;
  }

  function schedule() {
    clearInterval(timer);
    timer = setInterval(refresh, 15 * 60 * 1000);
  }

  ipcMain.handle('weather-get', () => last || refresh());
  ipcMain.handle('weather-search', (_e, q) => search(q).catch(() => []));
  ipcMain.handle('weather-set', async (_e, place) => {
    ctx.data.settings.weather = { ...ctx.settings.weather, city: place.name + (place.country ? ', ' + place.country : ''), lat: place.lat, lon: place.lon };
    ctx.save();
    ctx.send('settings', ctx.settings);
    return refresh();
  });

  refresh();
  schedule();

  return {
    get: () => last,
    onSettings(s, prev) {
      if (!prev || s.weather.units !== prev.weather.units || s.weather.enabled !== prev.weather.enabled || s.weather.lat !== prev.weather.lat) refresh();
    },
    dispose() { clearInterval(timer); },
  };
};
