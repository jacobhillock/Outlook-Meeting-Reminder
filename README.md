# meeting-reminders

Watches for the Outlook reminder popup and keeps it glued to your mouse cursor so it can't hide behind other windows. Press **Escape** to release it.

Works with both **classic Outlook** (`OUTLOOK.EXE`) and **new Outlook** (`olk.exe`).

## Requirements

- Windows 10 1703+ (build 15063)
- [Node.js](https://nodejs.org) (LTS recommended)

## Setup Without Git

1. Download the ZIP from [github.com/jacobhillock/Outlook-Meeting-Reminder](https://github.com/jacobhillock/Outlook-Meeting-Reminder/archive/refs/heads/master.zip)
2. Extract it anywhere (e.g. `C:\Tools\meeting-reminders`)

Then run `install.bat` (see below).

### Run manually

```powershell
node src/main.js
```

### Install as a login startup task

Double-click **`install.bat`** — it will prompt for Administrator access, run `npm install`, register the Task Scheduler task, and start it immediately. No password is stored.

The scheduled task now starts both at logon and when you unlock your workstation, so if Windows tears the process down during a locked session it will be started again on unlock.

To remove it, double-click **`uninstall.bat`**.

### Monitoring

1. In **Task Scheduler**
2. Go to the left panel and find **Task Scheduler Library**
3. Look for *MeetingReminders* in the list

## Setup and Install With Git

```powershell
git clone https://github.com/jacobhillock/Outlook-Meeting-Reminder.git
cd Outlook-Meeting-Reminder
npm install
npm run install-task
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

If Task Scheduler shows **`0x8007042B`** after you lock and unlock Windows, reinstall the task so the updated triggers are registered:

```powershell
.\uninstall.bat
.\install.bat
```

That recreates the task with both **logon** and **session unlock** triggers and keeps it from launching duplicate copies when it is already running.

Run the diagnostic script **while the reminder popup is visible** to inspect all top-level windows:

```powershell
node debug-windows.js
```
