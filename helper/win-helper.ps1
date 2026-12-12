# Notcher - Windows helper
# Long-running process. Writes one JSON object per line to stdout, reads one command per line from stdin.
# Handles: now-playing media, volume, mic mute, brightness, clipboard changes, mouse/keyboard input
# for the phone deck, window list + taskbar replacement, fullscreen detection, and AI agent processes.

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Emit($obj) {
  $json = $obj | ConvertTo-Json -Compress -Depth 4
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

# ---------- Native code: Core Audio + user32 ----------
$native = @"
using System;
using System.Runtime.InteropServices;
namespace NotchIsland {
  [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr p);
    int UnregisterControlChangeNotify(IntPtr p);
    int GetChannelCount(out uint c);
    int SetMasterVolumeLevel(float level, ref Guid ctx);
    int SetMasterVolumeLevelScalar(float level, ref Guid ctx);
    int GetMasterVolumeLevel(out float level);
    int GetMasterVolumeLevelScalar(out float level);
    int SetChannelVolumeLevel(uint ch, float level, ref Guid ctx);
    int SetChannelVolumeLevelScalar(uint ch, float level, ref Guid ctx);
    int GetChannelVolumeLevel(uint ch, out float level);
    int GetChannelVolumeLevelScalar(uint ch, out float level);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
    int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
  }
  [StructLayout(LayoutKind.Sequential)] public struct PROPERTYKEY { public Guid fmtid; public int pid; }
  // PROPVARIANT is 24 bytes on x64; only the type and the string pointer are read
  [StructLayout(LayoutKind.Explicit, Size = 24)] public struct PROPVARIANT { [FieldOffset(0)] public short vt; [FieldOffset(8)] public IntPtr p; }
  [ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IPropertyStore {
    int GetCount(out int n);
    int GetAt(int i, out PROPERTYKEY key);
    int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
  }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IMMDevice {
    int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    int OpenPropertyStore(int access, out IPropertyStore props);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
  }
  [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IMMDeviceCollection {
    int GetCount(out uint n);
    int Item(uint i, out IMMDevice device);
  }
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int flow, int mask, out IMMDeviceCollection devices);
    int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
  }
  // Undocumented but long-stable Windows interface used by every "switch audio device" tool
  [ComImport, Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IPolicyConfig {
    int GetMixFormat(); int GetDeviceFormat(); int ResetDeviceFormat(); int SetDeviceFormat(); int GetProcessingPeriod();
    int SetProcessingPeriod(); int GetShareMode(); int SetShareMode(); int GetPropertyValue(); int SetPropertyValue();
    int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, int role);
  }
  [ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")]
  public class PolicyConfigClient { }
  public class AudioDev { public string Id; public string Name; public bool Default; }
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  public class MMDeviceEnumerator { }

  public static class Audio {
    static IAudioEndpointVolume Ep(int flow) {
      IMMDeviceEnumerator en = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice dev;
      Marshal.ThrowExceptionForHR(en.GetDefaultAudioEndpoint(flow, flow == 0 ? 1 : 0, out dev));
      Guid iid = typeof(IAudioEndpointVolume).GUID;
      object o;
      Marshal.ThrowExceptionForHR(dev.Activate(ref iid, 23, IntPtr.Zero, out o));
      return (IAudioEndpointVolume)o;
    }
    public static float GetVolume() { float v; Ep(0).GetMasterVolumeLevelScalar(out v); return v; }
    public static void SetVolume(float v) { Guid g = Guid.Empty; Ep(0).SetMasterVolumeLevelScalar(Math.Max(0f, Math.Min(1f, v)), ref g); }
    // flow: 0 = speakers, 1 = microphone
    public static bool GetMute(int flow) { bool m; Ep(flow).GetMute(out m); return m; }
    public static void SetMute(int flow, bool m) { Guid g = Guid.Empty; Ep(flow).SetMute(m, ref g); }

    // flow: 0 = playback (speakers/headphones), 1 = recording (microphones)
    public static AudioDev[] Devices(int flow) {
      var list = new System.Collections.Generic.List<AudioDev>();
      IMMDeviceEnumerator en = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      string defId = "";
      try { IMMDevice d; if (en.GetDefaultAudioEndpoint(flow, flow == 0 ? 1 : 0, out d) == 0) d.GetId(out defId); } catch { }
      IMMDeviceCollection col;
      Marshal.ThrowExceptionForHR(en.EnumAudioEndpoints(flow, 1, out col));   // 1 = active devices
      uint n; col.GetCount(out n);
      var key = new PROPERTYKEY { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 }; // friendly name
      for (uint i = 0; i < n; i++) {
        IMMDevice dev; if (col.Item(i, out dev) != 0) continue;
        string id; dev.GetId(out id);
        string name = id;
        try {
          IPropertyStore ps; dev.OpenPropertyStore(0, out ps);
          PROPVARIANT pv; ps.GetValue(ref key, out pv);
          if (pv.vt == 31 && pv.p != IntPtr.Zero) name = Marshal.PtrToStringUni(pv.p);
        } catch { }
        list.Add(new AudioDev { Id = id, Name = name, Default = id == defId });
      }
      return list.ToArray();
    }
    public static void SetDefault(string id) {
      var pc = (IPolicyConfig)(new PolicyConfigClient());
      for (int role = 0; role < 3; role++) pc.SetDefaultEndpoint(id, role);   // console, multimedia, communications
    }
  }

  public static class U32 {
    [DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    public static void Key(byte vk) { keybd_event(vk, 0, 0, UIntPtr.Zero); keybd_event(vk, 0, 2, UIntPtr.Zero); }
  }

  public static class Input {
    [DllImport("user32.dll")] static extern void mouse_event(uint f, int dx, int dy, int data, UIntPtr extra);
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    public static void Move(int dx, int dy) { mouse_event(0x0001, dx, dy, 0, UIntPtr.Zero); }
    public static void Button(string b, string action) {
      uint down = b == "r" ? 0x0008u : (b == "m" ? 0x0020u : 0x0002u);
      uint up = b == "r" ? 0x0010u : (b == "m" ? 0x0040u : 0x0004u);
      if (action != "up") mouse_event(down, 0, 0, 0, UIntPtr.Zero);
      if (action != "down") mouse_event(up, 0, 0, 0, UIntPtr.Zero);
    }
    public static void Scroll(int v, int h) {
      if (v != 0) mouse_event(0x0800, 0, 0, v, UIntPtr.Zero);
      if (h != 0) mouse_event(0x1000, 0, 0, h, UIntPtr.Zero);
    }
    // Press keys in order, release in reverse (e.g. Win+A = 0x5B,0x41)
    public static void KeyDown(byte vk) { keybd_event(vk, 0, 0, UIntPtr.Zero); }
    public static void KeyUp(byte vk) { keybd_event(vk, 0, 2, UIntPtr.Zero); }
    public static void Combo(byte[] vks) {
      foreach (byte k in vks) keybd_event(k, 0, 0, UIntPtr.Zero);
      for (int i = vks.Length - 1; i >= 0; i--) keybd_event(vks[i], 0, 2, UIntPtr.Zero);
    }
  }

  public class WinInfo { public long Hwnd; public string Title; public int Pid; public string Path; public bool Active; public bool Minimized; }

  public static class Win {
    public delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO mi);
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int val, int size);
    [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] static extern int DwmGetRect(IntPtr h, int attr, out RECT val, int size);
    [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
    [DllImport("user32.dll", EntryPoint = "GetWindowLong")] static extern int GetStyle(IntPtr h, int i);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, System.Text.StringBuilder s, ref int size);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();

    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }

    static string Text(IntPtr h) { var sb = new System.Text.StringBuilder(512); GetWindowText(h, sb, 512); return sb.ToString(); }
    public static string Cls(IntPtr h) { var sb = new System.Text.StringBuilder(256); GetClassName(h, sb, 256); return sb.ToString(); }
    public static string ProcPath(int pid) {
      IntPtr hp = OpenProcess(0x1000, false, pid);
      if (hp == IntPtr.Zero) return "";
      try { var sb = new System.Text.StringBuilder(1024); int n = 1024; return QueryFullProcessImageName(hp, 0, sb, ref n) ? sb.ToString() : ""; }
      finally { CloseHandle(hp); }
    }
    public static int Pid(IntPtr h) { int pid; GetWindowThreadProcessId(h, out pid); return pid; }

    // Top-level windows that would appear on a taskbar
    public static WinInfo[] List(long[] skip) {
      var list = new System.Collections.Generic.List<WinInfo>();
      IntPtr fg = GetForegroundWindow();
      var skipSet = new System.Collections.Generic.List<long>(skip);
      EnumWindows((h, l) => {
        if (!IsWindowVisible(h)) return true;
        if (skipSet.Contains(h.ToInt64())) return true;
        int ex = GetWindowLong(h, -20);
        if ((ex & 0x80) != 0) return true;                       // WS_EX_TOOLWINDOW
        if (GetWindow(h, 4) != IntPtr.Zero && (ex & 0x40000) == 0) return true; // owned, not WS_EX_APPWINDOW
        int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
        string t = Text(h); if (string.IsNullOrWhiteSpace(t)) return true;
        string c = Cls(h); if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd") return true;
        int pid = Pid(h);
        list.Add(new WinInfo { Hwnd = h.ToInt64(), Title = t, Pid = pid, Path = ProcPath(pid), Active = h == fg, Minimized = IsIconic(h) });
        return true;
      }, IntPtr.Zero);
      return list.ToArray();
    }

    public static void Activate(long hwnd) {
      IntPtr h = new IntPtr(hwnd);
      if (IsIconic(h)) ShowWindow(h, 9);
      keybd_event(0x12, 0, 0, UIntPtr.Zero);  // tap Alt so Windows allows the focus change
      SetForegroundWindow(h);
      keybd_event(0x12, 0, 2, UIntPtr.Zero);
    }
    public static void Minimize(long hwnd) { ShowWindow(new IntPtr(hwnd), 6); }
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    // Maximize <-> restore (the menu bar's Window > Zoom)
    public static void Zoom(long hwnd) { IntPtr h = new IntPtr(hwnd); ShowWindow(h, IsZoomed(h) ? 9 : 3); }
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
    public static void Close(long hwnd) { PostMessage(new IntPtr(hwnd), 0x0010, IntPtr.Zero, IntPtr.Zero); }

    public static bool TaskbarVisible() { IntPtr t = FindWindow("Shell_TrayWnd", null); return t != IntPtr.Zero && IsWindowVisible(t); }
    public static void ShowTaskbar(bool show) {
      int cmd = show ? 5 : 0;
      IntPtr t = FindWindow("Shell_TrayWnd", null);
      if (t != IntPtr.Zero) ShowWindow(t, cmd);
      IntPtr s = IntPtr.Zero;
      while ((s = FindWindowEx(IntPtr.Zero, s, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) ShowWindow(s, cmd);
    }

    // Returns pid of the foreground window if it covers its whole monitor (game / video fullscreen), else 0
    public static int FullscreenPid() {
      IntPtr h = GetForegroundWindow();
      if (h == IntPtr.Zero) return 0;
      string c = Cls(h);
      if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Windows.UI.Core.CoreWindow") return 0;
      RECT r;
      // visible bounds (without the invisible resize border a maximized window has), fall back to the window rect
      if (DwmGetRect(h, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0 && !GetWindowRect(h, out r)) return 0;
      if (IsZoomed(h)) return 0; // a maximized app window is not a fullscreen game
      if ((GetStyle(h, -16) & 0x00C00000) == 0x00C00000) return 0; // has a title bar: a normal window that happens to fill the screen
      // ask Windows itself: 2 = a full-screen app, 3 = Direct3D exclusive full screen, 4 = presentation mode
      int qs; if (SHQueryUserNotificationState(out qs) == 0 && qs != 2 && qs != 3 && qs != 4) return 0;
      var mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
      if (!GetMonitorInfo(MonitorFromWindow(h, 2), ref mi)) return 0;
      bool full = r.Left <= mi.rcMonitor.Left && r.Top <= mi.rcMonitor.Top && r.Right >= mi.rcMonitor.Right && r.Bottom >= mi.rcMonitor.Bottom;
      return full ? Pid(h) : 0;
    }
  }

  public static class Desk {
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr after, string c, string t);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] static extern bool EnumWindows(Win.EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfo(uint a, uint b, System.Text.StringBuilder c, uint d);

    // Put a window behind the desktop icons (for video wallpapers). Handles the classic layout
    // (separate WorkerW) and the Windows 11 24H2+ layout (WorkerW inside Progman).
    public static string Attach(long hwnd, int x, int y, int w, int h) {
      IntPtr me = new IntPtr(hwnd);
      IntPtr progman = FindWindow("Progman", null);
      if (progman == IntPtr.Zero) return "no-progman";
      IntPtr r;
      SendMessageTimeout(progman, 0x052C, new IntPtr(0xD), new IntPtr(0x1), 0, 1000, out r);
      SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0, 1000, out r);
      int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77);
      IntPtr defView = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
      IntPtr innerWorker = FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
      if (defView != IntPtr.Zero && innerWorker != IntPtr.Zero) {
        // 24H2+: become a layered child of Progman, just below the icons
        SetWindowLong(me, -20, GetWindowLong(me, -20) | 0x80000);
        SetLayeredWindowAttributes(me, 0, 255, 2);
        SetParent(me, progman);
        SetWindowPos(me, defView, x - vx, y - vy, w, h, 0x0010);
        return "progman";
      }
      IntPtr worker = IntPtr.Zero;
      EnumWindows((top, l) => {
        if (FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) worker = FindWindowEx(IntPtr.Zero, top, "WorkerW", null);
        return true;
      }, IntPtr.Zero);
      if (worker == IntPtr.Zero) return "no-workerw";
      SetParent(me, worker);
      SetWindowPos(me, IntPtr.Zero, x - vx, y - vy, w, h, 0x0014);
      return "workerw";
    }
    public static void Detach(long hwnd) { SetParent(new IntPtr(hwnd), IntPtr.Zero); }
    // Repaint the normal wallpaper after a video wallpaper is removed
    public static void RefreshWallpaper() {
      var sb = new System.Text.StringBuilder(520);
      if (SystemParametersInfo(0x73, 520, sb, 0)) SystemParametersInfo(0x14, 0, sb, 3);
    }
    // Keep desktop widgets under every other window
    public static void Bottom(long hwnd) { SetWindowPos(new IntPtr(hwnd), new IntPtr(1), 0, 0, 0, 0, 0x0013); }
  }

  public static class Sys {
    [DllImport("powrprof.dll")] static extern uint PowerSetActiveOverlayScheme(ref Guid g);
    [DllImport("powrprof.dll")] static extern uint PowerGetEffectiveOverlayScheme(out Guid g);
    [DllImport("powrprof.dll")] static extern bool SetSuspendState(bool hibernate, bool force, bool disableWake);
    [DllImport("user32.dll")] static extern bool LockWorkStation();
    [StructLayout(LayoutKind.Sequential)] struct RBINFO { public int cbSize; public long size; public long items; }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHQueryRecycleBin(string root, ref RBINFO info);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHEmptyRecycleBin(IntPtr h, string root, uint flags);

    // Windows 10/11 power mode slider: efficiency / balanced / performance
    public static string GetPowerMode() { Guid g; return PowerGetEffectiveOverlayScheme(out g) == 0 ? g.ToString() : ""; }
    public static void SetPowerMode(string guid) { Guid g = new Guid(guid); PowerSetActiveOverlayScheme(ref g); }
    public static void Sleep() { SetSuspendState(false, false, false); }
    public static void Lock() { LockWorkStation(); }
    public static long BinItems() { var i = new RBINFO(); i.cbSize = Marshal.SizeOf(typeof(RBINFO)); return SHQueryRecycleBin(null, ref i) == 0 ? i.items : -1; }
    public static void EmptyBin() { SHEmptyRecycleBin(IntPtr.Zero, null, 0); } // 0 = Windows asks for confirmation
  }

  public static class AppBar {
    [StructLayout(LayoutKind.Sequential)] struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint uCallbackMessage; public uint uEdge; public Win.RECT rc; public IntPtr lParam; }
    [DllImport("shell32.dll")] static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
    static APPBARDATA Data(IntPtr h) { var d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(typeof(APPBARDATA)); d.hWnd = h; return d; }

    public static int GetState() { var d = Data(IntPtr.Zero); return (int)SHAppBarMessage(4, ref d).ToUInt32(); }
    public static void SetState(int state) { var d = Data(IntPtr.Zero); d.lParam = new IntPtr(state); SHAppBarMessage(10, ref d); }

    // Reserve a strip along one edge of the primary screen (physical pixels). edge: 0 left, 1 top, 2 right, 3 bottom
    public static void Register(long hwnd, int size, int edge) {
      var d = Data(new IntPtr(hwnd));
      d.uCallbackMessage = 0x8123;
      SHAppBarMessage(0, ref d);                     // ABM_NEW (no-op if already registered)
      d.uEdge = (uint)edge;
      int w = GetSystemMetrics(0), h = GetSystemMetrics(1);
      d.rc.Left = 0; d.rc.Top = 0; d.rc.Right = w; d.rc.Bottom = h;
      if (edge == 0) d.rc.Right = size; else if (edge == 2) d.rc.Left = w - size; else if (edge == 1) d.rc.Bottom = size; else d.rc.Top = h - size;
      SHAppBarMessage(2, ref d);                     // ABM_QUERYPOS
      if (edge == 0) d.rc.Right = d.rc.Left + size; else if (edge == 2) d.rc.Left = d.rc.Right - size; else if (edge == 1) d.rc.Bottom = d.rc.Top + size; else d.rc.Top = d.rc.Bottom - size;
      SHAppBarMessage(3, ref d);                     // ABM_SETPOS
    }
    public static void Unregister(long hwnd) { var d = Data(new IntPtr(hwnd)); SHAppBarMessage(1, ref d); }
  }
}
"@
try { Add-Type -TypeDefinition $native -ErrorAction Stop } catch { Emit @{ type = 'error'; where = 'native'; message = "$_" } }
try { [void][NotchIsland.Win]::SetProcessDPIAware() } catch { }

# ---------- App icons: real, large icons for any window (incl. Store apps) via the shell ----------
$iconsSrc = @"
using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
namespace NotchIsland {
  public static class Icons {
    [StructLayout(LayoutKind.Sequential)] struct SIZE { public int cx; public int cy; }
    [StructLayout(LayoutKind.Sequential)] struct PKEY { public Guid fmtid; public int pid; }
    [StructLayout(LayoutKind.Explicit, Size = 24)] struct PV { [FieldOffset(0)] public short vt; [FieldOffset(8)] public IntPtr p; }
    [ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IStore { int GetCount(out int n); int GetAt(int i, out PKEY key); int GetValue(ref PKEY key, out PV pv); }
    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IImageFactory { [PreserveSig] int GetImage(SIZE size, int flags, out IntPtr hbm); }
    [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IStore ps);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHCreateItemFromParsingName(string path, IntPtr pbc, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IImageFactory f);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int access, bool inherit, int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern int GetApplicationUserModelId(IntPtr proc, ref int len, StringBuilder id);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
    [DllImport("shcore.dll")] static extern int CreateStreamOverRandomAccessStream([MarshalAs(UnmanagedType.IUnknown)] object ras, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out System.Runtime.InteropServices.ComTypes.IStream st);

    // Read all bytes of a WinRT random-access stream (e.g. album art) through a classic COM IStream
    public static byte[] ReadWinRtStream(object ras) {
      Guid iid = new Guid("0000000c-0000-0000-C000-000000000046");
      System.Runtime.InteropServices.ComTypes.IStream st;
      int hr = CreateStreamOverRandomAccessStream(ras, ref iid, out st);
      if (hr != 0 || st == null) throw new COMException("CreateStreamOverRandomAccessStream failed", hr);
      var ms = new MemoryStream(); byte[] buf = new byte[65536]; IntPtr pRead = Marshal.AllocHGlobal(4);
      try {
        st.Seek(0, 0, IntPtr.Zero);
        while (true) { st.Read(buf, buf.Length, pRead); int n = Marshal.ReadInt32(pRead); if (n <= 0) break; ms.Write(buf, 0, n); if (ms.Length > 8000000) break; }
      } finally { Marshal.FreeHGlobal(pRead); Marshal.ReleaseComObject(st); }
      return ms.ToArray();
    }

    // The app id Windows itself groups the taskbar by (Store apps, Settings, Terminal...)
    public static string Aumid(long hwnd, int pid) {
      try {
        Guid g = new Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"); IStore ps;
        if (SHGetPropertyStoreForWindow(new IntPtr(hwnd), ref g, out ps) == 0 && ps != null) {
          PKEY k = new PKEY { fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = 5 }; PV v;
          if (ps.GetValue(ref k, out v) == 0 && v.vt == 31 && v.p != IntPtr.Zero) { string s = Marshal.PtrToStringUni(v.p); if (!String.IsNullOrEmpty(s)) return s; }
        }
      } catch { }
      try {
        IntPtr h = OpenProcess(0x1000, false, pid);
        if (h != IntPtr.Zero) {
          int len = 512; var sb = new StringBuilder(len);
          int r = GetApplicationUserModelId(h, ref len, sb); CloseHandle(h);
          if (r == 0) return sb.ToString();
        }
      } catch { }
      return "";
    }

    // A PNG (base64) of the shell's icon for a file path or "shell:AppsFolder\<aumid>", at the given size, with transparency
    public static string Png(string parsing, int size) {
      IImageFactory f; Guid g = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b");
      if (SHCreateItemFromParsingName(parsing, IntPtr.Zero, ref g, out f) != 0 || f == null) return null;
      IntPtr hbm;
      if (f.GetImage(new SIZE { cx = size, cy = size }, 0x1 | 0x4, out hbm) != 0 || hbm == IntPtr.Zero) return null; // BIGGERSIZEOK | ICONONLY
      try {
        using (Bitmap src = Image.FromHbitmap(hbm)) {
          Rectangle rc = new Rectangle(0, 0, src.Width, src.Height);
          BitmapData bd = src.LockBits(rc, ImageLockMode.ReadOnly, src.PixelFormat);
          try {
            using (Bitmap argb = new Bitmap(bd.Width, bd.Height, bd.Stride, PixelFormat.Format32bppPArgb, bd.Scan0))
            using (MemoryStream ms = new MemoryStream()) { argb.Save(ms, ImageFormat.Png); return Convert.ToBase64String(ms.ToArray()); }
          } finally { src.UnlockBits(bd); }
        }
      } finally { DeleteObject(hbm); }
    }
  }
}
"@
try { Add-Type -TypeDefinition $iconsSrc -ReferencedAssemblies System.Drawing -ErrorAction Stop } catch { Emit @{ type = 'error'; where = 'icons'; message = "$_" } }
$script:aumids = @{}

# ---------- WinRT media sessions ----------
$script:mgr = $null
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime -ErrorAction Stop
  $script:asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    })[0]
  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.RandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
} catch { Emit @{ type = 'error'; where = 'winrt'; message = "$_" } }

function AwaitProgress($op, [Type]$t1, [Type]$t2) {
  if (-not $script:asTaskProgress) {
    $script:asTaskProgress = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperationWithProgress`2' })[0]
  }
  $task = $script:asTaskProgress.MakeGenericMethod($t1, $t2).Invoke($null, @($op))
  [void]$task.Wait(4000)
  return $task.Result
}
function Await($op, [Type]$type) {
  $task = $script:asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op))
  [void]$task.Wait(4000)
  return $task.Result
}

try {
  $script:mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
} catch { Emit @{ type = 'error'; where = 'media-manager'; message = "$_" } }

function Get-Session {
  if ($null -eq $script:mgr) { return $null }
  try { return $script:mgr.GetCurrentSession() } catch { return $null }
}

function Read-NetStream($net) {
  $ms = New-Object System.IO.MemoryStream
  $net.CopyTo($ms)
  $b = $ms.ToArray()
  $net.Dispose(); $ms.Dispose()
  return ,$b
}
function Get-Thumb($props) {
  try {
    if ($null -eq $props.Thumbnail) { return $null }
    $stream = Await ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if ($null -eq $stream) { return $null }
    $bytes = $null; $errs = @()
    # 0) native: wrap the WinRT stream as a COM IStream and read it in C#
    try { $bytes = [NotchIsland.Icons]::ReadWinRtStream($stream) } catch { $errs += "IStream: $_" }
    # 1) straight to a .NET stream
    if ($null -eq $bytes -or $bytes.Length -eq 0) { $bytes = $null; try { $bytes = Read-NetStream ([System.IO.WindowsRuntimeStreamExtensions]::AsStream([Windows.Storage.Streams.IRandomAccessStream]$stream)) } catch { $errs += "AsStream: $_" } }
    if ($null -eq $bytes) { try { $bytes = Read-NetStream ([System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead([Windows.Storage.Streams.IInputStream]$stream)) } catch { $errs += "AsStreamForRead: $_" } }
    # 2) copy it (Windows does the reading) into an in-memory stream that PowerShell can read
    if ($null -eq $bytes) {
      try {
        $mem = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
        $op = [Windows.Storage.Streams.RandomAccessStream]::CopyAsync([Windows.Storage.Streams.IInputStream]$stream, $mem.GetOutputStreamAt(0))
        $null = AwaitProgress $op ([UInt64]) ([UInt64])
        $bytes = Read-NetStream ([System.IO.WindowsRuntimeStreamExtensions]::AsStream($mem))
      } catch { $errs += "Copy: $_" }
    }
    if ($null -eq $bytes -or $bytes.Length -eq 0) {
      $msg = ($errs -join ' | ')
      if ($msg -and $script:thumbErr -ne $msg) { $script:thumbErr = $msg; Emit @{ type = 'error'; where = 'album-art'; message = $msg } }
      return $null
    }
    $script:thumbErr = ''
    $ct = 'image/png'
    try { if ($stream.ContentType) { $ct = "$($stream.ContentType)" } } catch { }
    if ($bytes.Length -gt 3 -and $bytes[0] -eq 0xFF -and $bytes[1] -eq 0xD8) { $ct = 'image/jpeg' }
    return "data:$ct;base64," + [Convert]::ToBase64String($bytes)
  } catch {
    if ($script:thumbErr -ne "$_") { $script:thumbErr = "$_"; Emit @{ type = 'error'; where = 'album-art'; message = "$_" } }
    return $null
  }
}

$script:lastMediaKey = ''
$script:lastTrackKey = ''
$script:lastThumb = $null
$script:thumbTries = 0
$script:thumbErr = 'x'

function Poll-Media {
  $s = Get-Session
  if ($null -eq $s) {
    if ($script:lastMediaKey -ne 'none') { $script:lastMediaKey = 'none'; $script:lastTrackKey = ''; Emit @{ type = 'media'; active = $false } }
    return
  }
  try {
    $props = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $pb = $s.GetPlaybackInfo()
    $tl = $s.GetTimelineProperties()
    $status = "$($pb.PlaybackStatus)"
    $end = [double]$tl.EndTime.TotalSeconds
    $pos = [double]$tl.Position.TotalSeconds
    if ($status -eq 'Playing' -and $end -gt 0) {
      $pos += ([DateTimeOffset]::Now - $tl.LastUpdatedTime).TotalSeconds
      if ($pos -gt $end) { $pos = $end }
    }
    $title = "$($props.Title)"; $artist = "$($props.Artist)"; $album = "$($props.AlbumTitle)"
    $app = "$($s.SourceAppUserModelId)"
    $trackKey = "$app|$title|$artist"
    $thumbChanged = $false
    if ($trackKey -ne $script:lastTrackKey) {
      $script:lastTrackKey = $trackKey
      $script:lastThumb = Get-Thumb $props
      $script:thumbTries = 0
      $thumbChanged = $true
    } elseif ($null -eq $script:lastThumb -and $script:thumbTries -lt 12) {
      # Spotify and browsers often publish the artwork a moment after the title
      $script:thumbTries++
      $t = Get-Thumb $props
      if ($null -ne $t) { $script:lastThumb = $t; $thumbChanged = $true }
    }
    $key = "$trackKey|$status|$([math]::Round($pos))|$([math]::Round($end))"
    if ($key -ne $script:lastMediaKey -or $thumbChanged) {
      $script:lastMediaKey = $key
      $msg = @{ type = 'media'; active = $true; title = $title; artist = $artist; album = $album; app = $app;
        status = $status; position = $pos; duration = $end; canSeek = [bool]$pb.Controls.IsPlaybackPositionEnabled }
      if ($thumbChanged) { $msg.thumb = $script:lastThumb; $msg.thumbChanged = $true }
      Emit $msg
    }
  } catch { }
}

function Emit-Audio {
  $m = @{ type = 'audio' }
  try { $m.volume = [math]::Round([NotchIsland.Audio]::GetVolume(), 3) } catch { $m.volume = $null }
  try { $m.muted = [NotchIsland.Audio]::GetMute(0) } catch { $m.muted = $null }
  try { $m.mic = [NotchIsland.Audio]::GetMute(1) } catch { $m.mic = $null }
  Emit $m
}

function Get-Brightness {
  try { return (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1).CurrentBrightness } catch { return $null }
}
function Set-Brightness([int]$v) {
  try {
    $m = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop | Select-Object -First 1
    Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$v } -ErrorAction Stop | Out-Null
  } catch { }
}

function Media-Op([string]$op) {
  $s = Get-Session
  if ($null -ne $s) {
    try {
      switch ($op) {
        'toggle' { $null = Await ($s.TryTogglePlayPauseAsync()) ([bool]) }
        'play'   { $null = Await ($s.TryPlayAsync()) ([bool]) }
        'pause'  { $null = Await ($s.TryPauseAsync()) ([bool]) }
        'next'   { $null = Await ($s.TrySkipNextAsync()) ([bool]) }
        'prev'   { $null = Await ($s.TrySkipPreviousAsync()) ([bool]) }
      }
      $script:lastMediaKey = ''
      return
    } catch { }
  }
  # Fallback: simulate media keys
  switch ($op) {
    'toggle' { [NotchIsland.U32]::Key(0xB3) }
    'play'   { [NotchIsland.U32]::Key(0xB3) }
    'pause'  { [NotchIsland.U32]::Key(0xB3) }
    'next'   { [NotchIsland.U32]::Key(0xB0) }
    'prev'   { [NotchIsland.U32]::Key(0xB1) }
  }
}


# ---------- taskbar replacement state ----------
$script:taskbarHidden = $false
$script:prevAbState = -1
# The user's own taskbar setting is saved to a file the first time we hide the taskbar, so it survives
# crashes and restarts, and is put back exactly when Notcher lets go.
$script:tbStateFile = Join-Path $env:APPDATA 'Notcher\taskbar-state.txt'
$oldTbState = Join-Path $env:APPDATA 'Notch Island\taskbar-state.txt'
if ((Test-Path $oldTbState) -and -not (Test-Path $script:tbStateFile)) { try { New-Item -ItemType Directory -Force -Path (Split-Path $script:tbStateFile) | Out-Null; Move-Item $oldTbState $script:tbStateFile -Force } catch { } }
function Read-SavedTbState { try { if (Test-Path $script:tbStateFile) { return [int](Get-Content $script:tbStateFile -Raw).Trim() } } catch { }; return -1 }
$script:appbars = @{}
$script:descCache = @{}
$script:skipHwnds = @()

# Give Windows its own taskbar back (state + visibility)
function Show-RealTaskbar {
  try {
    $saved = Read-SavedTbState
    if ($saved -ge 0) { [NotchIsland.AppBar]::SetState($saved) } elseif ($script:prevAbState -ge 0) { [NotchIsland.AppBar]::SetState($script:prevAbState) }
    $script:prevAbState = -1
    try { Remove-Item $script:tbStateFile -ErrorAction SilentlyContinue } catch { }
    [NotchIsland.Win]::ShowTaskbar($true)
  } catch { }
  $script:taskbarHidden = $false
}
# On quit / crash: also release every screen edge we reserved (taskbar, dock, menu bar)
function Restore-Taskbar {
  try {
    foreach ($h in @($script:appbars.Keys)) { [NotchIsland.AppBar]::Unregister([long]$h) }
    $script:appbars = @{}
  } catch { }
  Show-RealTaskbar
}

function Hide-Taskbar {
  try {
    $saved = Read-SavedTbState
    if ($saved -lt 0) {
      $saved = [NotchIsland.AppBar]::GetState()
      try { New-Item -ItemType Directory -Force -Path (Split-Path $script:tbStateFile) | Out-Null; Set-Content -Path $script:tbStateFile -Value $saved } catch { }
    }
    $script:prevAbState = $saved
    [NotchIsland.AppBar]::SetState(1)      # auto-hide, so Windows gives the space back
    [NotchIsland.Win]::ShowTaskbar($false)
    $script:taskbarHidden = $true
  } catch { Emit @{ type = 'error'; where = 'taskbar'; message = "$_" } }
}

function Emit-Windows {
  try {
    $list = [NotchIsland.Win]::List([long[]]$script:skipHwnds)
    $arr = @($list | ForEach-Object {
      $h = "$($_.Hwnd)"
      if (-not $script:aumids.ContainsKey($h)) { try { $script:aumids[$h] = [NotchIsland.Icons]::Aumid([long]$_.Hwnd, [int]$_.Pid) } catch { $script:aumids[$h] = '' } }
      @{ hwnd = $h; title = $_.Title; pid = $_.Pid; path = $_.Path; active = $_.Active; min = $_.Minimized; aumid = $script:aumids[$h] } })
    if ($script:aumids.Count -gt 400) { $script:aumids = @{} }
    Emit @{ type = 'windows'; list = $arr }
  } catch { }
}

# AI agent processes (Claude Code, Codex, Gemini CLI, Antigravity, Hermes, Cursor agent)
function Emit-Agents {
  $found = @{}
  try {
    $procs = Get-CimInstance Win32_Process -Filter "Name='claude.exe' OR Name='codex.exe' OR Name='node.exe' OR Name='Antigravity.exe' OR Name='python.exe' OR Name='pythonw.exe' OR Name='hermes.exe' OR Name='gemini.exe' OR Name='cursor-agent.exe'" -ErrorAction Stop
    foreach ($p in $procs) {
      $n = "$($p.Name)".ToLower(); $c = "$($p.CommandLine)".ToLower()
      if ($n -eq 'claude.exe' -or $c -match '@anthropic-ai[\\/]claude-code|claude-code[\\/]cli') { $found['claude'] = 1 + [int]$found['claude'] }
      elseif ($n -eq 'codex.exe' -or $c -match '@openai[\\/]codex') { $found['codex'] = 1 + [int]$found['codex'] }
      elseif ($n -eq 'gemini.exe' -or $c -match '@google[\\/]gemini-cli') { $found['gemini'] = 1 + [int]$found['gemini'] }
      elseif ($n -eq 'antigravity.exe') { $found['antigravity'] = 1 }
      elseif ($n -eq 'hermes.exe' -or $c -match 'hermes[-_]agent|[\\/]hermes(\.py)?\s|-m hermes') { $found['hermes'] = 1 + [int]$found['hermes'] }
      elseif ($n -eq 'cursor-agent.exe' -or $c -match 'cursor-agent') { $found['cursor'] = 1 + [int]$found['cursor'] }
    }
  } catch { }
  Emit @{ type = 'agents'; running = $found }
}

$script:lastFg = -1
function Poll-Foreground {
  try {
    $fpid = [NotchIsland.Win]::FullscreenPid()
    if ($fpid -ne $script:lastFg) {
      $script:lastFg = $fpid
      $name = ''
      if ($fpid -gt 0) { $name = [System.IO.Path]::GetFileName([NotchIsland.Win]::ProcPath($fpid)) }
      Emit @{ type = 'fullscreen'; pid = $fpid; name = $name }
    }
  } catch { }
}

# Apps currently using the microphone (from Windows privacy records) -> call timer on the island
$script:lastMic = ''
function Poll-MicUse {
  $apps = @(); $since = [long]0
  try {
    $base = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone'
    foreach ($k in (Get-ChildItem $base -Recurse -ErrorAction Stop)) {
      $p = Get-ItemProperty $k.PSPath -ErrorAction SilentlyContinue
      if ($null -ne $p -and $null -ne $p.LastUsedTimeStart -and $p.LastUsedTimeStop -eq 0 -and $p.LastUsedTimeStart -gt 0) {
        $name = ($k.PSChildName -replace '#', '\')
        $leaf = ($name.Split('\')[-1] -replace '\.exe$', '')
        if ($name -notmatch '\\') { $leaf = $leaf.Split('_')[0].Split('.')[-1] }   # packaged app id -> short name
        $apps += $leaf
        if ($since -eq 0 -or $p.LastUsedTimeStart -lt $since) { $since = [long]$p.LastUsedTimeStart }
      }
    }
  } catch { return }
  $key = ($apps | Sort-Object) -join '|'
  if ($key -ne $script:lastMic) {
    $script:lastMic = $key
    $ms = 0
    if ($since -gt 0) { $ms = [long]([DateTime]::FromFileTimeUtc($since) - [DateTime]'1970-01-01').TotalMilliseconds }
    Emit @{ type = 'mic-use'; apps = @($apps); since = $ms }
  }
}

# ---------- Wi-Fi / Bluetooth radios (WinRT, no admin needed) ----------
$script:radios = $null
function Get-Radios {
  if ($null -ne $script:radios) { return $script:radios }
  try {
    $null = [Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime]
    $null = Await ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus])
    $script:radios = Await ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
  } catch { $script:radios = @() }
  return $script:radios
}
function Emit-Radios {
  $m = @{ type = 'radios'; wifi = $null; bt = $null }
  foreach ($r in (Get-Radios)) {
    if ("$($r.Kind)" -eq 'WiFi') { $m.wifi = ("$($r.State)" -eq 'On') }
    elseif ("$($r.Kind)" -eq 'Bluetooth') { $m.bt = ("$($r.State)" -eq 'On') }
  }
  Emit $m
}
function Set-Radio([string]$kind, [bool]$on) {
  $want = if ($kind -eq 'bt') { 'Bluetooth' } else { 'WiFi' }
  foreach ($r in (Get-Radios)) {
    if ("$($r.Kind)" -eq $want) {
      try { $null = Await ($r.SetStateAsync($(if ($on) { 'On' } else { 'Off' }))) ([Windows.Devices.Radios.RadioAccessStatus]) } catch { }
    }
  }
  Start-Sleep -Milliseconds 300
  Emit-Radios
}

$script:PowerModes = @{ eff = '961cc777-2547-4f9d-8174-7d86181b8a7a'; bal = '00000000-0000-0000-0000-000000000000'; perf = 'ded574b5-45a0-4f42-8737-46345c09c238' }
function Emit-Power {
  $mode = $null
  try {
    $g = [NotchIsland.Sys]::GetPowerMode()
    foreach ($k in $script:PowerModes.Keys) { if ($script:PowerModes[$k] -eq $g) { $mode = $k } }
  } catch { }
  Emit @{ type = 'power'; mode = $mode }
}

function Handle([string]$line) {
  $parts = $line.Trim().Split(' ', 2)
  $cmd = $parts[0]
  $arg = if ($parts.Count -gt 1) { $parts[1] } else { '' }
  switch ($cmd) {
    'media'      { Media-Op $arg }
    'seek'       {
      $s = Get-Session
      if ($null -ne $s) { try { $null = Await ($s.TryChangePlaybackPositionAsync([long]([double]$arg * 10000000))) ([bool]); $script:lastMediaKey = '' } catch { } }
    }
    'getaudio'   { Emit-Audio }
    'setvol'     { try { [NotchIsland.Audio]::SetVolume([float]$arg) } catch { }; Emit-Audio }
    'togglemute' { try { [NotchIsland.Audio]::SetMute(0, -not [NotchIsland.Audio]::GetMute(0)) } catch { }; Emit-Audio }
    'togglemic'  { try { [NotchIsland.Audio]::SetMute(1, -not [NotchIsland.Audio]::GetMute(1)) } catch { }; Emit-Audio }
    'getbright'  { Emit @{ type = 'bright'; value = (Get-Brightness) } }
    'setbright'  { Set-Brightness ([int]$arg); Emit @{ type = 'bright'; value = (Get-Brightness) } }
    'ping'       { Emit @{ type = 'pong' } }
    'mmove'      { $xy = $arg.Split(' '); [NotchIsland.Input]::Move([int]$xy[0], [int]$xy[1]) }
    'mbtn'       { $ba = $arg.Split(' '); [NotchIsland.Input]::Button($ba[0], $(if ($ba.Count -gt 1) { $ba[1] } else { 'click' })) }
    'mscroll'    { $vh = $arg.Split(' '); [NotchIsland.Input]::Scroll([int]$vh[0], $(if ($vh.Count -gt 1) { [int]$vh[1] } else { 0 })) }
    'keys'       { $vks = [byte[]]@($arg.Split(',') | ForEach-Object { [Convert]::ToByte($_.Trim(), 16) }); [NotchIsland.Input]::Combo($vks) }
    'kdown'      { [NotchIsland.Input]::KeyDown([Convert]::ToByte($arg.Trim(), 16)) }
    'kup'        { [NotchIsland.Input]::KeyUp([Convert]::ToByte($arg.Trim(), 16)) }
    'windows'    { Emit-Windows }
    'skip'       { $script:skipHwnds = @($arg.Split(',') | Where-Object { $_ } | ForEach-Object { [long]$_ }) }
    'activate'   { [NotchIsland.Win]::Activate([long]$arg); Emit-Windows }
    'minimize'   { [NotchIsland.Win]::Minimize([long]$arg); Emit-Windows }
    'taskbar'    { if ($arg -eq 'hide') { Hide-Taskbar } else { Show-RealTaskbar } }
    'appbar'     { $hh = $arg.Split(' '); $edge = if ($hh.Count -gt 2) { [int]$hh[2] } else { 3 }; $script:appbars["$($hh[0])"] = 1; [NotchIsland.AppBar]::Register([long]$hh[0], [int]$hh[1], $edge) }
    'appbar-off' { if ($script:appbars.ContainsKey($arg)) { [NotchIsland.AppBar]::Unregister([long]$arg); $script:appbars.Remove($arg) } }
    'agents'     { Emit-Agents }
    'icon'       {
      # icon <id>|<path or aumid:...>
      $p = $arg.Split('|', 2); $data = $null
      try {
        $t = $p[1]
        $parsing = if ($t.StartsWith('aumid:')) { 'shell:AppsFolder\' + $t.Substring(6) } else { $t }
        $b = [NotchIsland.Icons]::Png($parsing, 128)
        if ($b) { $data = 'data:image/png;base64,' + $b }
      } catch { }
      Emit @{ type = 'icon'; id = $p[0]; data = $data }
    }
    'devices'    {
      $o = @(); $i = @()
      try { $o = @([NotchIsland.Audio]::Devices(0) | ForEach-Object { @{ id = $_.Id; name = $_.Name; def = $_.Default } }) } catch { }
      try { $i = @([NotchIsland.Audio]::Devices(1) | ForEach-Object { @{ id = $_.Id; name = $_.Name; def = $_.Default } }) } catch { }
      Emit @{ type = 'devices'; out = $o; in = $i }
    }
    'setdevice'  { try { [NotchIsland.Audio]::SetDefault($arg) } catch { }; Start-Sleep -Milliseconds 200; Handle 'devices'; Emit-Audio }
    'wallinfo'   {
      $d = Get-ItemProperty 'HKCU:\Control Panel\Desktop' -ErrorAction SilentlyContinue
      $c = Get-ItemProperty 'HKCU:\Control Panel\Colors' -ErrorAction SilentlyContinue
      $wp = "$($d.WallPaper)"
      $tw = Join-Path $env:APPDATA 'Microsoft\Windows\Themes\TranscodedWallpaper'
      if ([string]::IsNullOrWhiteSpace($wp) -or -not (Test-Path -LiteralPath $wp)) { if (Test-Path -LiteralPath $tw) { $wp = $tw } else { $wp = '' } }
      $mt = 0; if ($wp) { try { $mt = [long]((Get-Item -LiteralPath $wp).LastWriteTimeUtc - [DateTime]'1970-01-01').TotalMilliseconds } catch { } }
      Emit @{ type = 'wallinfo'; path = $wp; style = "$($d.WallpaperStyle)"; tile = "$($d.TileWallpaper)"; color = "$($c.Background)"; mtime = $mt }
    }
    'radios'     { Emit-Radios }
    'radio'      { $ra = $arg.Split(' '); Set-Radio $ra[0] ($ra[1] -eq 'on') }
    'getpower'   { Emit-Power }
    'setpower'   { if ($script:PowerModes.ContainsKey($arg)) { try { [NotchIsland.Sys]::SetPowerMode($script:PowerModes[$arg]) } catch { } }; Emit-Power }
    'sleep'      { [NotchIsland.Sys]::Sleep() }
    'lock'       { [NotchIsland.Sys]::Lock() }
    'bin'        { Emit @{ type = 'bin'; items = [NotchIsland.Sys]::BinItems() } }
    'emptybin'   { [NotchIsland.Sys]::EmptyBin(); Emit @{ type = 'bin'; items = [NotchIsland.Sys]::BinItems() } }
    'fg'         {
      $h = [NotchIsland.Win]::GetForegroundWindow()
      $fp = [NotchIsland.Win]::ProcPath([NotchIsland.Win]::Pid($h))
      if (-not $script:descCache.ContainsKey($fp)) {
        $d = ''
        try { $d = (Get-Item -LiteralPath $fp -ErrorAction Stop).VersionInfo.FileDescription } catch { }
        if ([string]::IsNullOrWhiteSpace($d)) { $d = [System.IO.Path]::GetFileNameWithoutExtension($fp) }
        $script:descCache[$fp] = $d
      }
      $cls = [NotchIsland.Win]::Cls($h)
      Emit @{ type = 'fg'; hwnd = "$($h.ToInt64())"; path = $fp; name = $script:descCache[$fp]; desktop = ($cls -eq 'Progman' -or $cls -eq 'WorkerW') }
    }
    'zoom'       { [NotchIsland.Win]::Zoom([long]$arg) }
    'wpattach'   { $a = $arg.Split(' '); $res = [NotchIsland.Desk]::Attach([long]$a[0], [int]$a[1], [int]$a[2], [int]$a[3], [int]$a[4]); Emit @{ type = 'wallpaper'; result = $res } }
    'wpdetach'   { [NotchIsland.Desk]::Detach([long]$arg); [NotchIsland.Desk]::RefreshWallpaper() }
    'bottom'     { foreach ($h in $arg.Split(',')) { if ($h) { [NotchIsland.Desk]::Bottom([long]$h) } } }
    'type'       {
      Add-Type -AssemblyName System.Windows.Forms
      $t = [regex]::Replace($arg, '[+^%~(){}\[\]]', '{$0}')
      [System.Windows.Forms.SendKeys]::SendWait($t)
    }
    'close'      { [NotchIsland.Win]::Close([long]$arg) }
    'quit'       { Restore-Taskbar; exit 0 }
  }
}

# Left hidden by an earlier run that didn't exit cleanly? Give the taskbar back first.
try {
  if (-not [NotchIsland.Win]::TaskbarVisible()) {
    $saved = Read-SavedTbState
    [NotchIsland.AppBar]::SetState($(if ($saved -ge 0) { $saved } else { 2 }))
    [NotchIsland.Win]::ShowTaskbar($true)
    try { Remove-Item $script:tbStateFile -ErrorAction SilentlyContinue } catch { }
  }
} catch { }
Emit @{ type = 'ready'; media = ($null -ne $script:mgr) }
Emit-Audio
Emit @{ type = 'bright'; value = (Get-Brightness) }

# Async stdin reader (StreamReader, not Console.In, so ReadLineAsync does not block)
$stdin = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), [System.Text.Encoding]::UTF8)
$pending = $stdin.ReadLineAsync()
$lastClip = [uint32]0
try { $lastClip = [NotchIsland.U32]::GetClipboardSequenceNumber() } catch { }
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$next = @{ clip = 0; media = 0; audio = 3000; fg = 500; tb = 2000; mic = 1500 }

while ($true) {
  # Wake as soon as a command arrives (phone trackpad needs low latency), otherwise every 100 ms
  [void]$pending.Wait(100)
  while ($pending.IsCompleted) {
    $line = $pending.Result
    if ($null -eq $line) { Restore-Taskbar; exit 0 }   # parent closed or crashed: always give the taskbar back
    if ($line.Trim().Length -gt 0) { try { Handle $line } catch { } }
    $pending = $stdin.ReadLineAsync()
  }

  $now = $sw.ElapsedMilliseconds
  if ($now -ge $next.clip) {
    $next.clip = $now + 150
    try {
      $seq = [NotchIsland.U32]::GetClipboardSequenceNumber()
      if ($seq -ne $lastClip) { $lastClip = $seq; Emit @{ type = 'clipboard'; seq = $seq } }
    } catch { }
  }
  if ($now -ge $next.media) { $next.media = $now + 900; Poll-Media }
  if ($now -ge $next.audio) { $next.audio = $now + 3000; Emit-Audio }
  if ($now -ge $next.fg) { $next.fg = $now + 1000; Poll-Foreground }
  if ($now -ge $next.mic) { $next.mic = $now + 2000; Poll-MicUse }
  if ($now -ge $next.tb) { $next.tb = $now + 2000; if ($script:taskbarHidden) { [NotchIsland.Win]::ShowTaskbar($false) } }  # explorer sometimes re-shows it
}
