// Calls tab support: list speakers/microphones and switch the Windows default device (via the helper).
const { ipcMain } = require('electron');

module.exports = function calls(ctx) {
  let devices = { out: [], in: [] };
  ctx.onHelper('devices', (m) => { devices = { out: m.out || [], in: m.in || [] }; ctx.send('devices', devices); });
  ctx.onHelper('$ready', () => ctx.helperCmd('devices'));
  ipcMain.handle('devices-get', () => { ctx.helperCmd('devices'); return devices; });
  ipcMain.on('device-set', (_e, id) => { if (typeof id === 'string' && /^[\w{}.\-#\\]{4,200}$/.test(id)) ctx.helperCmd('setdevice ' + id); });
  return {};
};
