const { contextBridge, ipcRenderer, webUtils } = require('electron');

const INVOKE = new Set([
  'pinned-get', 'pinned-browse', 'pinned-add-path', 'pinned-remove', 'pinned-move', 'pinned-launch',
  'weather-get', 'weather-search', 'weather-set',
  'agents-info', 'agents-install-claude', 'agents-uninstall-claude', 'agents-install-codex', 'agents-uninstall-codex', 'agents-clear',
  'deck-info', 'deck-enable', 'deck-new-code', 'deck-answer', 'deck-remove-device', 'files-share-start', 'files-share-stop',
  'tb-icon', 'tb-pinned', 'tb-downloads', 'taskbar-set',
  'game-browse-presentmon', 'game-status',
  'stream-status', 'chat-history', 'stream-save',
  'wallpaper-browse', 'wallpaper-set', 'wallpaper-status',
  'cal-range', 'cal-upcoming', 'cal-add', 'cal-delete', 'cal-feed-add', 'cal-feed-remove', 'cal-refresh',
  'lyrics-get',
  'web-sites', 'web-add', 'web-remove',
  'widgets-list', 'widgets-add', 'widgets-remove', 'widget-opts', 'widget-choose-photos',
  'todo-add', 'todo-toggle', 'todo-delete', 'todo-clear-done',
  'alerts-get', 'alerts-read', 'alerts-clear', 'alert-add',
  'menubar-set', 'quick-state', 'agents-usage', 'glass-snapshot', 'glass-wall', 'glass-choose', 'glass-reset',
  'devices-get', 'tb-wicon', 'apps-list', 'app-launch', 'focus-stats', 'focus-log', 'disks-get',
]);
const SEND = new Set([
  'tb-key', 'tb-mouse', 'tb-size', 'tb-open', 'tb-open-path', 'tb-drag', 'tb-trash-menu', 'tb-activate', 'tb-minimize', 'tb-launch', 'tb-open-island', 'tb-peek', 'tb-context', 'tb-settings-menu',
  'game-toggle', 'obs-toggle-record', 'chat-drawer', 'chat-clear',
  'web-open', 'web-hide', 'web-nav', 'widget-menu',
  'mb-menu', 'mb-action', 'radio-set', 'power-set', 'device-set', 'dnd-set',
]);
const EVENTS = new Set([
  'pinned', 'weather', 'agents', 'agent-alert', 'agents-error', 'deck-info', 'deck-pair', 'deck-error',
  'tb-windows', 'tb-pinned', 'tb-style', 'tb-hide', 'tb-reveal', 'tb-bin', 'game-status', 'game-error', 'gstats',
  'stream-status', 'stream-alert', 'chat-message', 'chat-cleared', 'settings', 'stats', 'audio', 'media',
  'wp-media', 'wp-pause', 'wallpaper-error',
  'calendar-changed', 'calendar-alert', 'calendar-next', 'lyrics', 'web-state',
  'wg-init', 'wg-weather', 'wg-todos', 'wg-stats', 'wg-calendar', 'wg-edit', 'widgets', 'todos',
  'alerts', 'mic-use', 'mic-call',
  'mb-fg', 'mb-radios', 'mb-style', 'radios', 'power', 'glass-wall-changed', 'devices', 'wg-net', 'wg-disks', 'gstyle', 'wg-audio',
]);

const on = (channel) => (cb) => {
  const fn = (_e, payload) => cb(payload);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('island', {
  init: () => ipcRenderer.invoke('init'),
  setMode: (m) => ipcRenderer.invoke('set-mode', m),
  focus: () => ipcRenderer.send('focus-window'),
  saveSettings: (s) => ipcRenderer.invoke('save-settings', s),

  clipCopy: (id) => ipcRenderer.invoke('clip-copy', id),
  clipPin: (id) => ipcRenderer.invoke('clip-pin', id),
  clipDelete: (id) => ipcRenderer.invoke('clip-delete', id),
  clipClear: () => ipcRenderer.invoke('clip-clear'),

  pathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch { return file.path || ''; } },
  shelfGet: () => ipcRenderer.invoke('shelf-get'),
  shelfAdd: (paths) => ipcRenderer.invoke('shelf-add', paths),
  shelfRemove: (p) => ipcRenderer.invoke('shelf-remove', p),
  shelfClear: () => ipcRenderer.invoke('shelf-clear'),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  showInFolder: (p) => ipcRenderer.invoke('show-in-folder', p),
  openExternal: (u) => ipcRenderer.invoke('open-external', u),
  startDrag: (paths) => ipcRenderer.send('start-drag', paths),

  reminderAdd: (r) => ipcRenderer.invoke('reminder-add', r),
  reminderDone: (id) => ipcRenderer.invoke('reminder-done', id),
  reminderDelete: (id) => ipcRenderer.invoke('reminder-delete', id),
  reminderSnooze: (id, minutes) => ipcRenderer.invoke('reminder-snooze', { id, minutes }),
  notify: (title, body) => ipcRenderer.invoke('notify', { title, body }),

  media: (op) => ipcRenderer.send('media', op),
  seek: (sec) => ipcRenderer.send('seek', sec),
  setVolume: (v) => ipcRenderer.send('set-volume', v),
  toggleMute: () => ipcRenderer.send('toggle-mute'),
  toggleMic: () => ipcRenderer.send('toggle-mic'),
  setBrightness: (v) => ipcRenderer.send('set-brightness', v),
  refreshAudio: () => ipcRenderer.send('refresh-audio'),
  openSettingsUri: (u) => ipcRenderer.send('open-settings-uri', u),
  quit: () => ipcRenderer.send('quit'),

  onMedia: on('media'),
  onAudio: on('audio'),
  onBright: on('bright'),
  onStats: on('stats'),
  onClips: on('clips'),
  onShelf: on('shelf'),
  onReminders: on('reminders'),
  onReminderDue: on('reminder-due'),
  onMicToast: on('mic-toast'),
  onCommand: on('command'),
  onSettings: on('settings'),

  // generic, whitelisted access for the feature modules and extra windows
  call: (ch, ...args) => (INVOKE.has(ch) ? ipcRenderer.invoke(ch, ...args) : Promise.reject(new Error('blocked: ' + ch))),
  emit: (ch, ...args) => { if (SEND.has(ch)) ipcRenderer.send(ch, ...args); },
  on: (ch, cb) => (EVENTS.has(ch) ? on(ch)(cb) : () => {}),
});
