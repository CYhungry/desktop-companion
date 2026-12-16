# Cookie desktop-sensing helper. Long-running; reads JSON commands on stdin, writes JSON lines on stdout.
# Commands: windows | binInfo | binEmpty | binLocate | ping
# All rectangles are PHYSICAL screen pixels (the process is made per-monitor DPI aware); main converts to DIP.
param([uint32]$SelfPid = 0)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = $utf8
[Console]::InputEncoding = $utf8

$src = @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class CookieNative {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr h, int idx);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
  [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] public static extern int DwmGetWindowAttributeInt(IntPtr h, int attr, out int v, int size);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern int SHQueryRecycleBin(string root, ref RBINFO info);
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern int SHEmptyRecycleBin(IntPtr hwnd, string root, uint flags);

  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L; public int T; public int R; public int B; }
  [StructLayout(LayoutKind.Sequential)] public struct RBINFO { public int cbSize; public long size; public long count; }

  public static bool MakeDpiAware() {
    try { return SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { return false; }
  }

  static string Esc(string s) {
    var sb = new StringBuilder();
    foreach (char c in s) {
      if (c == '"') sb.Append("\\\"");
      else if (c == '\\') sb.Append("\\\\");
      else if (c < 0x20) sb.Append(string.Format("\\u{0:x4}", (int)c));
      else sb.Append(c);
    }
    return sb.ToString();
  }

  static RECT Rect(IntPtr h) {
    RECT r;
    if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(h, out r);
    return r;
  }

  public static string Windows(uint selfPid) {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
    var sb = new StringBuilder("{\"list\":[");
    bool first = true;
    IntPtr fg = GetForegroundWindow();
    EnumWindows(delegate (IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h) || IsIconic(h)) return true;
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid == selfPid) return true;
      int cloaked = 0;
      if (DwmGetWindowAttributeInt(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      long ex = GetWindowLongPtr(h, -20).ToInt64();
      if ((ex & 0x80L) != 0 && (ex & 0x40000L) == 0) return true;   // tool window
      if ((ex & 0x20L) != 0) return true;                            // click-through overlay
      var cls = new StringBuilder(256); GetClassName(h, cls, 256); string c = cls.ToString();
      if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "Windows.UI.Core.CoreWindow") return true;
      var t = new StringBuilder(512); GetWindowText(h, t, 512); string title = t.ToString();
      if (title.Length == 0) return true;
      RECT r = Rect(h);
      int w = r.R - r.L, hh = r.B - r.T;
      if (w < 60 || hh < 40) return true;
      if (!first) sb.Append(',');
      first = false;
      sb.Append("{\"id\":").Append(h.ToInt64())
        .Append(",\"title\":\"").Append(Esc(title))
        .Append("\",\"cls\":\"").Append(Esc(c))
        .Append("\",\"x\":").Append(r.L).Append(",\"y\":").Append(r.T)
        .Append(",\"w\":").Append(w).Append(",\"h\":").Append(hh)
        .Append(",\"max\":").Append(IsZoomed(h) ? "true" : "false")
        .Append(",\"fg\":").Append(h == fg ? "true" : "false").Append('}');
      return true;
    }, IntPtr.Zero);
    sb.Append("],\"fg\":");
    if (fg != IntPtr.Zero) {
      RECT fr = Rect(fg);
      var fc = new StringBuilder(256); GetClassName(fg, fc, 256);
      uint fpid; GetWindowThreadProcessId(fg, out fpid);
      sb.Append("{\"id\":").Append(fg.ToInt64())
        .Append(",\"cls\":\"").Append(Esc(fc.ToString()))
        .Append("\",\"x\":").Append(fr.L).Append(",\"y\":").Append(fr.T)
        .Append(",\"w\":").Append(fr.R - fr.L).Append(",\"h\":").Append(fr.B - fr.T)
        .Append(",\"self\":").Append(fpid == selfPid ? "true" : "false").Append('}');
    } else sb.Append("null");
    sb.Append('}');
    return sb.ToString();
  }

  public static string BinInfo() {
    RBINFO i = new RBINFO();
    i.cbSize = Marshal.SizeOf(typeof(RBINFO));
    int hr = SHQueryRecycleBin(null, ref i);
    if (hr != 0) return "{\"available\":false,\"count\":0,\"bytes\":0,\"hr\":" + hr + "}";
    return "{\"available\":true,\"count\":" + i.count + ",\"bytes\":" + i.size + "}";
  }

  public static string BinEmpty() {
    // SHERB_NOCONFIRMATION | SHERB_NOPROGRESSUI | SHERB_NOSOUND (Cookie asks the user himself, in his own UI)
    int hr = SHEmptyRecycleBin(IntPtr.Zero, null, 0x1 | 0x2 | 0x4);
    bool ok = hr == 0 || hr == unchecked((int)0x8000FFFF);
    return "{\"ok\":" + (ok ? "true" : "false") + ",\"hr\":" + hr + "}";
  }
}
'@

Add-Type -TypeDefinition $src -Language CSharp
$dpiAware = [CookieNative]::MakeDpiAware()
$script:uia = $false

function Get-BinIcon {
  if (-not $script:uia) {
    Add-Type -AssemblyName UIAutomationClient
    Add-Type -AssemblyName UIAutomationTypes
    $script:uia = $true
  }
  $name = (New-Object -ComObject Shell.Application).NameSpace(10).Self.Name
  $AE = [System.Windows.Automation.AutomationElement]
  $root = $AE::RootElement
  $itemCond = New-Object System.Windows.Automation.AndCondition(
    (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::ListItem)),
    (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name)))
  foreach ($cls in @('Progman', 'WorkerW')) {
    $cond = New-Object System.Windows.Automation.PropertyCondition($AE::ClassNameProperty, $cls)
    $tops = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $cond)
    foreach ($top in $tops) {
      $item = $top.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $itemCond)
      if ($item) {
        $r = $item.Current.BoundingRectangle
        if (-not $r.IsEmpty -and $r.Width -gt 0) {
          return @{ found = $true; x = [int]$r.X; y = [int]$r.Y; w = [int]$r.Width; h = [int]$r.Height; name = $name }
        }
      }
    }
  }
  return @{ found = $false; name = $name }
}

[Console]::Out.WriteLine('{"id":0,"ok":true,"data":{"ready":true,"dpiAware":' + $dpiAware.ToString().ToLower() + '}}')
[Console]::Out.Flush()

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $line = $line.Trim().TrimStart([char]0xFEFF)
  $brace = $line.IndexOf('{')
  if ($brace -lt 0) { continue }
  if ($brace -gt 0) { $line = $line.Substring($brace) }
  $id = 0
  try {
    $req = $line | ConvertFrom-Json
    $id = [int]$req.id
    switch ($req.cmd) {
      'windows'   { $data = [CookieNative]::Windows($SelfPid) }
      'binInfo'   { $data = [CookieNative]::BinInfo() }
      'binEmpty'  { $data = [CookieNative]::BinEmpty() }
      'binLocate' { $data = (Get-BinIcon | ConvertTo-Json -Compress) }
      'ping'      { $data = '"pong"' }
      default     { throw "unknown cmd $($req.cmd)" }
    }
    [Console]::Out.WriteLine('{"id":' + $id + ',"ok":true,"data":' + $data + '}')
  } catch {
    $msg = ($_.Exception.Message -replace '["\\]', "'") -replace "[\r\n\t]", ' '
    [Console]::Out.WriteLine('{"id":' + $id + ',"ok":false,"error":"' + $msg + '"}')
  }
  [Console]::Out.Flush()
}
