# Plan: Outlook Reminder Window Follower (Windows Service)

## TL;DR
Node.js app using `koffi` (no-compile FFI) to call Win32 APIs directly. Polls every 15s for the classic Outlook `OUTLOOK.EXE` reminder window (`#32770` class + "Reminder" in title + process verification). When found, enters follow mode: moves the window to the mouse cursor every 100ms. Pressing Escape (detected via `GetAsyncKeyState`) exits follow mode. Auto-started at login via a Task Scheduler "At logon" task running as the current user — no password stored, no Session 0 issues.

## Key Decisions
- Hotkey: Escape (VK_ESCAPE = 0x1B via GetAsyncKeyState polling)
- Follow behavior: continuous (100ms tick)
- Targeting: classic OUTLOOK.EXE only (new Outlook reminders are toast notifications — NOT detectable via Win32 HWND)
- Service account: logged-in user (Session 1+) — required for GetAsyncKeyState and desktop window access
- No extra native modules beyond koffi (koffi has prebuilt binaries, no compile step)
- Startup mechanism: Task Scheduler "At logon" task (not a Windows service) — runs as the logged-in user with no stored password, avoids Session 0 isolation entirely
- DPI awareness: `SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)` called at startup — required for correct multi-monitor coordinate handling

## Project Structure
```
meeting-reminders/
├── package.json
├── src/
│   ├── main.js       — entry point: start() fn, polling loop, follow mode orchestration
│   ├── winapi.js     — koffi bindings for all Win32 calls
│   └── finder.js     — EnumWindows-based Outlook reminder window search
├── install.js        — creates Task Scheduler "At logon" task via schtasks (no password needed)
└── uninstall.js      — deletes the Task Scheduler task
```

## Steps

### Phase 1 — Project Scaffold
1. Create package.json: name="meeting-reminders", main="src/main.js", scripts for install/uninstall, dep: koffi only (no node-windows)
2. No other dependencies needed

### Phase 2 — Win32 Bindings (src/winapi.js)
3. At module load time, call `SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)` via koffi (user32.dll). This must happen before any coordinate-related API calls. If the call fails (older Windows), fall back silently — do not crash.
4. Load user32.dll via koffi, define:
   - EnumWindows (koffi.proto callback for EnumWindowsProc)
   - GetWindowTextW, GetWindowTextLengthW
   - GetClassName (with ANSI version for #32770 which is ASCII)
   - GetWindowRect → RECT struct {left, top, right, bottom}
   - SetWindowPos(hwnd, insertAfter, x, y, w, h, flags) — HWND params as void*
   - GetCursorPos → POINT struct {x, y}
   - GetAsyncKeyState(vKey)
   - IsWindow, IsWindowVisible
   - GetWindowThreadProcessId
5. Load kernel32.dll: OpenProcess, QueryFullProcessImageNameW, CloseHandle
6. Export helper functions: readWString(buf), wStringBuf(size)
7. Export all constants: VK_ESCAPE=0x1B, HWND_TOPMOST=-1 (as BigInt for koffi void* param), HWND_NOTOPMOST=-2, SWP_* flags

### Phase 3 — Window Finder (src/finder.js)
8. findOutlookReminderWindow(): calls EnumWindows with callback:
   - Skip if !IsWindowVisible(hwnd)
   - GetClassNameA — skip if !== "#32770"
   - GetWindowTextW — skip if title doesn't include "Reminder" (case-insensitive)
   - GetWindowThreadProcessId → OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION) → QueryFullProcessImageNameW → check basename is "OUTLOOK.EXE" → CloseHandle
   - If match: save hwnd, return false (stop enumeration)
9. Returns HWND (as koffi pointer/number) or null

### Phase 4 — Main Logic (src/main.js)
10. State: followMode=false, followInterval=null, lastEscDown=false
11. startFollowMode(hwnd):
    - SetWindowPos to HWND_TOPMOST (once on entry, SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE)
    - followInterval = setInterval(100ms):
      - If !IsWindow(hwnd): exitFollowMode(); return
      - GetCursorPos → {x, y}  ← physical pixels (correct due to DPI awareness set at startup)
      - GetWindowRect(hwnd) → compute width/height
      - SetWindowPos(hwnd, null, x+16, y+16, 0, 0, SWP_NOSIZE|SWP_NOZORDER|SWP_NOACTIVATE) — offset 16px so cursor isn't covered
      - escNow = !!(GetAsyncKeyState(VK_ESCAPE) & 0x8000)
      - If escNow && !lastEscDown: exitFollowMode()
      - lastEscDown = escNow
12. exitFollowMode():
    - clearInterval(followInterval)
    - SetWindowPos to HWND_NOTOPMOST (SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE)
    - followMode = false
13. start(): setInterval(15000):
    - If followMode: return (skip)
    - hwnd = findOutlookReminderWindow()
    - If hwnd: followMode=true; startFollowMode(hwnd)
14. module.exports = { start } — called directly by Task Scheduler (no service wrapper needed)

### Phase 5 — Task Scheduler Install/Uninstall
15. install.js:
    - Determine absolute path to node.exe (process.execPath) and src/main.js
    - Run via child_process.execSync:
      `schtasks /Create /TN "MeetingReminders" /TR "\"<node>\" \"<main.js>\"" /SC ONLOGON /RU "" /RL HIGHEST /F`
    - `/RU ""` means "current user" — no password required or stored
    - `/RL HIGHEST` ensures it has the same privileges as the logged-in user
    - `/F` overwrites if already exists
    - Optionally start immediately: `schtasks /Run /TN "MeetingReminders"`
16. uninstall.js:
    - `schtasks /Delete /TN "MeetingReminders" /F`
    - Optionally kill the running node process by name

## Relevant Files to Create
- `package.json`
- `src/winapi.js` — koffi bindings hub (includes DPI awareness init)
- `src/finder.js` — OUTLOOK.EXE #32770 window search
- `src/main.js` — polling + follow mode
- `install.js` — Task Scheduler at-logon task creator (no password)
- `uninstall.js` — Task Scheduler task deleter

## Verification
1. `node -e "console.log(require('./src/finder.js').findOutlookReminderWindow())"` — should return null (no Outlook open) or a truthy value (Outlook reminder open)
2. Open Outlook, trigger a reminder → run `node src/main.js` directly — verify window moves to cursor (correctly across monitors), stops on Escape
3. `node install.js` → verify task appears in Task Scheduler under the name "MeetingReminders"
4. Log off and back on → verify node process starts automatically
5. Trigger Outlook reminder with task running — verify full end-to-end follow behavior across monitors

## Constraints / Out of Scope
- New Outlook (olk.exe) reminders: uses toast notifications, not detectable via HWND — explicitly out of scope
- Windows version: `DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2` requires Windows 10 1703 (build 15063) or later; falls back gracefully on older versions

## Password Rotation Note
Using Task Scheduler with `/RU ""` (current user) means **no password is stored anywhere** — this is a key advantage over the Windows service approach. If you ever need to switch to a service-based approach, note that the SCM-stored credential would need to be updated every time your domain password rotates via: `sc config "MeetingReminders" password= "<newpass>"` or by re-running install.js.
