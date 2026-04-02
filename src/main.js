'use strict';

const win    = require('./winapi');
const finder = require('./finder');
const NODE_ENV = process.env.NODE_ENV || 'production'; // for debug logging

function logError(context, error) {
  const detail = error && error.stack ? error.stack : String(error);
  console.error(`[meeting-reminders] ${context}: ${detail}`);
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let followMode     = false;
let followInterval = null;
let lastEscDown    = false;

// ---------------------------------------------------------------------------
// Follow mode — moves the reminder window to the mouse cursor every 100 ms
// ---------------------------------------------------------------------------
function startFollowMode(hwnd) {
  console.log('[meeting-reminders] Reminder window found — entering follow mode. Press Escape to release.');

  // Bring window to topmost so it floats above other apps
  win.SetWindowPos(
    hwnd, win.HWND_TOPMOST,
    0, 0, 0, 0,
    win.SWP_NOMOVE | win.SWP_NOSIZE | win.SWP_NOACTIVATE
  );

  followInterval = setInterval(() => {
    try {
      // Stop tracking if the window was closed/dismissed
      if (!win.IsWindow(hwnd)) {
        exitFollowMode(hwnd, false);
        return;
      }

      // Move window to 16px below-right of the cursor
      const cursor = win.GetCursorPos();
      const rect   = win.GetWindowRect(hwnd);
      const w      = rect.right  - rect.left;
      const h      = rect.bottom - rect.top;

      win.SetWindowPos(
        hwnd, null,
        cursor.x + 16, cursor.y + 16,
        w, h,
        win.SWP_NOSIZE | win.SWP_NOZORDER | win.SWP_NOACTIVATE
      );

      // Detect Escape key on leading edge (press, not hold)
      const escNow = (win.GetAsyncKeyState(win.VK_ESCAPE) & 0x8000) !== 0;
      if (escNow && !lastEscDown) {
        exitFollowMode(hwnd, true);
      }
      lastEscDown = escNow;
    } catch (error) {
      logError('Follow mode tick failed', error);
      exitFollowMode(hwnd, false);
    }
  }, 100);
}

function exitFollowMode(hwnd, restoreZ) {
  clearInterval(followInterval);
  followInterval = null;
  followMode     = false;
  lastEscDown    = false;

  try {
    if (restoreZ && hwnd && win.IsWindow(hwnd)) {
      // Remove always-on-top flag
      win.SetWindowPos(
        hwnd, win.HWND_NOTOPMOST,
        0, 0, 0, 0,
        win.SWP_NOMOVE | win.SWP_NOSIZE | win.SWP_NOACTIVATE
      );
    }
  } catch (error) {
    logError('Follow mode cleanup failed', error);
  }

  console.log('[meeting-reminders] Follow mode exited — resuming polling.');
}

// ---------------------------------------------------------------------------
// Poll loop — runs every 15 seconds, lightweight
// ---------------------------------------------------------------------------
function start() {
  console.log('[meeting-reminders] Started. Polling every 15 s for Outlook reminder window...');

  setInterval(() => {
    try {
      if (NODE_ENV === 'development') {
        console.log('[meeting-reminders] Polling for reminder window...');
      }
      if (followMode) return; // already tracking a window
      if (NODE_ENV === 'development') {
        console.log('[meeting-reminders] Not in follow mode, searching for reminder window...');
      }

      const hwnd = finder.findOutlookReminderWindow();
      if (hwnd) {
        followMode = true;
        startFollowMode(hwnd);
      }
    } catch (error) {
      logError('Polling tick failed', error);
    }
  }, 15_000);

  // Also check immediately on startup so a pre-existing reminder is caught right away
  try {
    const hwnd = finder.findOutlookReminderWindow();
    if (hwnd) {
      followMode = true;
      startFollowMode(hwnd);
    }
  } catch (error) {
    logError('Initial reminder scan failed', error);
  }
}

process.on('unhandledRejection', (reason) => {
  logError('Unhandled rejection', reason);
});

process.on('uncaughtException', (error) => {
  logError('Uncaught exception', error);
  exitFollowMode(null, false);
});

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
start();
