# Notcher

A Dynamic Island–style overlay for Windows. A small pill sits at the top-center of your screen and opens into a panel when you hover over it.

## Run it

You need **Node.js 20 or newer** (`node -v` to check).

- **Easiest:** double-click `start.bat`. The first run installs packages (about a minute).
- **Terminal:** `npm install`, then `npm start`.
- **Installer:** double-click `build-installer.bat`. The `.exe` installer and a portable `.exe` end up in `dist`.

## Features

| Area | What it does |
|---|---|
| **Pill** | Date, time and weather. Shows song + equalizer while music plays, a timer countdown, a red **REC / LIVE** timer while OBS records or streams, "Claude needs you" when an AI agent is waiting, a spinner while one is working, and a red mic icon when the mic is muted. |
| **Home** | Now playing (artwork, seek, play/skip), clock, **weather with a 4-day forecast**, CPU/RAM/battery, AI agent status chips, next reminder. |
| **Glass design (default)** | Frosted glass everywhere. The island has a soft, slowly moving aurora behind frosted cards, coloured by the album art while music plays and by the time of day otherwise. Desktop widgets, the Dock, the menu bar and the chat drawer show your Windows wallpaper blurred behind them, lined up with where they sit, so they look like real glass on your desktop (Settings → Glass backdrop lets you pick a different image). Black, Graphite and Midnight themes are still there. |
| **Liquid glass theme** | The island blurs and bends whatever is behind it. While this theme is on, the island is hidden from screenshots and screen recordings, so it doesn't capture itself. |
| **Clipboard** | History of text, links, images and files with search, filters and pinning. Stays on this PC. |
| **File shelf** | Drop files on the island and drag them out later. **Send to phone** shows a QR code your phone can scan to download the files over Wi-Fi. The links stop working when the code is closed. |
| **Reminders + timer** | Quick reminders, repeats, snooze/done, and a countdown timer. Alerts stay on screen until you answer them. |
| **Controls** | Volume, brightness, mic mute in every app, **Wi-Fi and Bluetooth on/off**, and **power mode** (Efficiency / Balanced / Performance), plus shortcuts to Night light and Focus. |
| **AI agents** | **Usage limits**: Codex's real 5-hour and weekly limits (percent used and reset time, as Codex reports them), and Claude Code's current 5-hour block (tokens, replies, reset time) plus the last 7 days. Both are read from the agents' local logs. Status for Claude Code, Codex, Gemini CLI, Antigravity, Hermes and Cursor: *not running / running / working / needs you / done*. The island pops a toast (and optionally a Windows notification) when one needs your input or finishes. One-click setup for Claude Code and Codex. |
| **Phone deck** | Use your phone as a **trackpad**, **keyboard**, **presentation clicker**, **music remote** and **app launcher**. Nothing to install: scan a QR code. Off by default, and each phone must be approved on the PC. |
| **Stream** | **Twitch** chat (no login needed) and **YouTube** live chat in a movable drawer that stays on top of games. An **OBS** recording/streaming indicator with elapsed time, plus a record button. |
| **Game strip** | A black notch strip at the top (or a corner) with **FPS**, CPU / GPU / RAM bars with temperatures, **download speed** and the clock. Click-through. It shows automatically over fullscreen games, always, or on Ctrl+Alt+G. |
| **Dock (macOS style)** (optional) | Replaces the Windows taskbar with a Mac-style Dock: glass background, big icons that magnify under the cursor, a dot under running apps, kept apps and running apps split by a separator, Launchpad (opens Start), a **Downloads stack** that fans out your newest files, and a **Recycle Bin** that shows when it's full (right-click to empty it). It bounces apps while they open, can **auto-hide**, and can sit at the **bottom, left or right**. Right-click any app for Keep in Dock / Hide / Quit / Show in File Explorer. |
| **Menu bar (macOS style)** (optional) | A bar across the top. On the left are the system menu (About This PC, System Settings, Force Quit, Sleep, Restart, Shut Down, Lock Screen, Log Out) and the **active app's name in bold** with its menu (Hide, Quit, Keep in Dock) plus a Window menu (Minimize, Zoom). On the right are now playing, battery, Wi-Fi, Bluetooth, volume, search, Control Center and the date and time. The island sits in the middle like a MacBook notch. |
| **Other taskbar styles** | **Notch**: an animated notch along the bottom: icons magnify under the cursor like a dock, bounce while an app launches, pop in and out as windows open and close, an indicator slides to the active app, and the notch slides away for fullscreen apps. Has Start, search, task view, pinned + running apps (click to switch, click again to minimize, right-click to pin or close), quick settings, notifications/calendar and the clock. A classic **full bar** style is also available. |
| **Live wallpaper** | A looping video (MP4/WebM) or GIF plays behind your desktop icons on every monitor. It pauses during fullscreen apps and, optionally, on battery. |
| **Desktop widgets** | Clock, world clock, weather, to-do, photo slideshow, battery, timer, PC stats and calendar, pinned to the desktop. Drag them anywhere and resize them; right-click for options (cities, photo folder, lock, remove). |
| **Calendar** | A month view in the island with your own events (with repeats) plus read-only Google / Outlook / iCloud calendars via their iCal links. The pill shows "Standup in 12m" and an alert pops up before each event. |
| **Web drawer** | Pinned sites (WhatsApp Web, ChatGPT, Claude, YouTube Music, Gmail…) in a rounded drawer under the island that also works over games. Logins are remembered. Ctrl+Alt+W toggles it. |
| **Lyrics** | Lyrics that follow the song in the music card, with the current line highlighted. Optionally, the current line can show in the pill. They come from LRCLIB, a free, open lyrics database. |
| **Notification center** | The bell keeps a history of island alerts: reminders, timers, calendar, AI agents, OBS, phone pairing and calls. |
| **Call timer** | When any app (Zoom, Teams, Meet in a browser, Discord…) uses your mic, the pill shows a call timer, which turns red when you're muted. |
| **Calls tab** | A big mic button (Live / Muted), call timer with a Live / Muted badge, **speaker and microphone pickers** that switch the Windows default device, live level meters, a speaker chime test, a mic test, and a **camera check** preview. |
| **Music card** | Artwork with the playing app's badge, artist in the album colour, remaining time, **inline volume**, and a choice of scrubber: line, thick or **wave** (animates while playing). |
| **Look & feel (palette button)** | Theme, colour tint (auto from art/time of day, or rose, peach, mint, lavender, ocean, sand, mono), scrubber style, notch/floating shape, size (compact / normal / large), and accent colour from the album art. You can also hide tabs you don't use (Settings → Tabs). |
| **App launcher** | Search every Start-menu and Microsoft Store app, with your most-used apps first. Arrow keys + Enter to open; right-click to pin to the Dock. |
| **Focus** | Pomodoro ring (15/25/50/90 min) with automatic breaks, today's focus time, sessions, day streak and a 7-day chart. Do Not Disturb holds island alerts until you're done. |
| **Rainmeter-style desktop pieces** | **Big date** text straight on the wallpaper ("TUESDAY / 08 DECEMBER, 2026 / - 9:57 PM -") in Spaced, Minimal, Neon or Editorial style and any colour; an **audio visualizer** (bars, mirrored or wave) that reacts to whatever your PC is playing; and **disk meters** for every drive. |
| **Phone deck modes** | Besides trackpad/keyboard/media: a **Games** pad (hold-to-move WASD, Jump, Shift, Ctrl, E/R/Q, 1–4), a **Slides** clicker (big Prev/Next, start, black screen) and a **Movies** remote (±10 s, play/pause, volume, fullscreen, subtitles). The deck page can be added to your phone's home screen like an app. Held keys are always released if the phone disconnects. |
| **Position** | Top center, or a **side island** on the left or right edge. Main screen, **follow the mouse** across monitors, or **every display** (one island per monitor). |

### Shortcuts

| Keys | Action |
|---|---|
| `Ctrl + Alt + Space` | Open / close the island |
| `Ctrl + Alt + V` | Clipboard history |
| `Ctrl + Alt + M` | Mute / unmute the mic |
| `Ctrl + Alt + G` | Show / hide the game strip |
| `Ctrl + Alt + T` | Turn the taskbar replacement on / off |
| `Ctrl + Alt + C` | Open / close the stream chat drawer |
| `Ctrl + Alt + W` | Open / close the web drawer |
| `Ctrl + Alt + H` | Hide / show the island |

## Setup notes per feature

**Weather:** Settings → Weather → search your city. It uses Open-Meteo, which is free and needs no key. Only the city's coordinates are sent.

**AI agents:** open the Agents tab and click **Connect** next to Claude Code and/or Codex, then restart those tools.
- Claude Code: adds hooks to `%USERPROFILE%\.claude\settings.json`. Your existing settings and hooks are kept, a backup is saved as `settings.json.notch-backup`, and **Disconnect** removes only what was added.
- Codex: adds a `notify` line to `%USERPROFILE%\.codex\config.toml`. If you already have a `notify` setting, it won't be overwritten and you'll be told.
- Antigravity, Gemini CLI, Hermes and Cursor are detected as *running* automatically. Any script can report a status with the command under **Copy command**: it posts to `http://127.0.0.1:47823/hook/<name>`, which only accepts connections from this PC.

**Phone deck:** Phone tab → turn it on → scan the QR code → tap **Allow** on the island. The phone and PC must be on the same Wi-Fi. The first time, Windows Firewall will ask about Notcher: allow it on **private networks**. Each QR code works once, and you can remove a phone at any time. Pin apps in the same tab to launch them from your phone, and on the taskbar too.

**Stream:** Stream tab.
- Twitch: type the channel name.
- YouTube: paste the live video link (or a channel ID that starts with `UC`) and a **YouTube Data API v3 key** from Google Cloud Console. It's free, and the app polls slowly to stay inside the daily quota.
- OBS: in OBS go to *Tools → WebSocket Server Settings*, turn the server on, then enter the port (4455) and password here.

**Game strip FPS:** CPU, GPU and RAM work out of the box. NVIDIA GPU temperatures and VRAM use `nvidia-smi`, which installs with the driver. For **FPS**, install Intel's free **PresentMon** and point Settings → *FPS (PresentMon)* at its console `.exe`, or drop it into `%APPDATA%\Notcher\tools`. PresentMon needs either admin rights or your account in the *Performance Log Users* group. Overlays only show over borderless or windowed fullscreen, not exclusive fullscreen.

**Calendar:** Calendar tab → paste an iCal link → Add.
- Google Calendar: *Settings → your calendar → Integrate calendar → Secret address in iCal format*.
- Outlook: *Settings → Calendar → Shared calendars → Publish a calendar → ICS link*.
These calendars are read-only and refresh every 15 minutes. Events you add in the island are stored on this PC.

**Live wallpaper:** Desktop tab → Choose video… MP4 (H.264) and WebM play best. If the video ever shows in front of your icons instead of behind them, turn it off and on again; Windows' desktop layout differs slightly between versions.

**Desktop widgets:** Desktop tab → click a widget to add it. They stay below your other windows. Right-click a widget for its options.

**Dock and menu bar:** Desktop tab → Taskbar → Replace, pick **Dock (Mac)**, then turn on **Menu bar**. Right-click an empty part of the Dock for Magnification, Auto-hide and Position. Pin apps in the Phone tab or by right-clicking a running app → Keep in Dock.

**Taskbar replacement:** Settings → Taskbar. The real taskbar comes back when you turn this off, press Ctrl+Alt+T, quit, or if Notcher crashes. Tray icons from other apps can't be moved into a custom bar, so the **^** button shows the real Windows taskbar for 10 seconds when you need them.

## How it works

- **Electron** app with a plain HTML/CSS/JS UI (no framework).
- `helper/win-helper.ps1` is a background PowerShell process with embedded C#. It handles media sessions (WinRT), volume and mic (Core Audio), brightness (WMI), clipboard changes, mouse and keyboard input for the phone deck, the window list and taskbar hiding (user32/shell32), fullscreen detection, AI agent process detection, placing the wallpaper behind the desktop icons, keeping widgets at the bottom, and detecting which apps use the mic (Windows privacy records).
- `helper/stats-helper.ps1` reads GPU usage and CPU temperature, and runs only while the game strip is visible.
- Local servers: the agents endpoint is `127.0.0.1:47823`, reachable only from this PC. The phone deck is `:47824` on your Wi-Fi, and only while it's turned on or a "send to phone" code is showing.
- Data lives in `%APPDATA%\Notcher\data.json`.

## Folder structure

```
notch-island/
├── main.js                 # window, clipboard, shelf, reminders, tray, shortcuts; loads the modules
├── preload.js              # secure bridge between the windows and the main process
├── src/
│   ├── pinned.js           # pinned apps (phone launcher + taskbar)
│   ├── weather.js          # Open-Meteo weather
│   ├── agents.js           # AI agent status: hook endpoint, process scan, one-click setup
│   ├── deck.js             # phone deck server, pairing, files-to-phone
│   ├── taskbar.js          # taskbar replacement window + Windows taskbar hiding
│   ├── gamestrip.js        # game overlay: CPU/GPU/RAM/temps, PresentMon FPS
│   ├── stream.js           # Twitch + YouTube chat, OBS websocket, chat drawer
│   ├── calendar.js         # local events + ICS feeds (time zones, repeats), alerts
│   ├── lyrics.js           # synced lyrics from LRCLIB
│   ├── webdrawer.js        # pinned-sites drawer (sandboxed views)
│   ├── wallpaper.js        # live video wallpaper behind desktop icons
│   ├── widgets.js          # desktop widgets + to-dos
│   ├── menubar.js          # macOS-style menu bar
│   ├── glass.js            # wallpaper backdrop for the glass look
│   ├── calls.js            # audio device list + switching default speaker/mic
│   ├── apps.js             # app launcher (Start menu + Store apps), focus stats, disk usage
│   └── usage.js            # Claude Code / Codex usage limits from local logs
├── renderer/
│   ├── index.html, style.css, app.js     # the island
│   ├── glass.css, glass.js               # shared glass design + aurora + wallpaper alignment
│   ├── taskbar.html/.css/.js             # Dock / notch / full taskbar
│   ├── menubar.html, menubar.js          # the menu bar
│   ├── gamestrip.html, gamestrip.js      # the game strip
│   ├── chat.html, chat.js                # the chat drawer
│   ├── webdrawer.html, webdrawer.js      # web drawer chrome
│   ├── wallpaper.html, wallpaper.js      # live wallpaper surface
│   └── widget.html/.css/.js              # desktop widgets (one page, all types)
├── deck/                   # the page your phone opens (index.html, deck.css, deck.js, manifest + icon so it installs like an app)
├── helper/
│   ├── win-helper.ps1      # Windows integration (see above)
│   └── stats-helper.ps1    # GPU usage, network speed, CPU temperature
├── assets/                 # icons
├── start.bat, build-installer.bat
└── package.json            # Electron, electron-builder, ws, qrcode
```

## Troubleshooting

- **No song info, volume, phone mouse control or taskbar:** these all depend on the PowerShell helper. Run `npm start` from a terminal and look for `[helper error]` lines.
- **Phone can't connect:** check both devices are on the same Wi-Fi (not a guest network) and that Windows Firewall allows Notcher on private networks.
- **"Port is busy":** another app is using 47823 or 47824. Change `agents.port` / `deck.port` in `%APPDATA%\Notcher\data.json`.
- **Agent shows "Running" but never "Needs you":** click **Connect** in the Agents tab, then restart the agent.

## Not included

- **Other apps' Windows notifications** in the notification center. Reading them needs a Microsoft Store–packaged app with special permission, so the bell only shows Notcher's own alerts.
- **Other apps' tray icons** inside the custom taskbar (see the ^ button above).
- **21 languages**: the interface is English only.
- **Native Android/iOS apps** for the phone deck: the deck is a web page you can add to your home screen instead.
- **The visualizer** asks Windows for system-audio capture; it only analyses the sound locally and records nothing.
