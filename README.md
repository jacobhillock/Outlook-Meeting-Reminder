# meeting-reminders

Watches for the Outlook reminder popup and keeps it glued to your mouse cursor so it can't hide behind other windows. Press **Escape** to release it.

Works with both **classic Outlook** (`OUTLOOK.EXE`) and **new Outlook** (`olk.exe`).

## Requirements

- Windows 10 1703+ (build 15063)
- Node.js

## Setup

```bat
npm install
```

## Run manually

```bat
node src/main.js
```

## Install as a login startup task

Run once as Administrator — creates a Task Scheduler task that starts automatically when you log in. No password is stored.

```bat
node install.js
```

To remove it:

```bat
node uninstall.js
```

## How it works

| What | Detail |
|---|---|
| Poll interval | Every 15 seconds |
| Follow interval | Every 100 ms |
| Release hotkey | Escape |
| Window detection | Class + title + process name (supports both Outlook versions) |
| DPI scaling | Per-monitor aware — correct on multi-monitor / mixed-DPI setups |

## Troubleshooting

Run the diagnostic script **while the reminder popup is visible** to inspect all top-level windows:

```bat
node debug-windows.js
```
