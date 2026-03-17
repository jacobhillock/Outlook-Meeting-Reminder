'use strict';

const path = require('path');
const win  = require('./winapi');

/**
 * Searches all top-level windows for the Outlook reminder popup.
 *
 * Detection criteria (all must match):
 *   1. Window is visible
 *   2. Title contains "reminder" (case-insensitive)
 *   3. Owning process is OUTLOOK.EXE or olk.exe
 *   4. Window class matches what that Outlook version uses for its reminder popup:
 *        Classic Outlook (OUTLOOK.EXE) → "#32770" (standard Win32 dialog)
 *        New Outlook    (olk.exe)      → "Outlook Host"
 *
 * @returns {object|null} The matched HWND (koffi void* pointer) or null.
 */

const CLASS_BY_PROCESS = {
  'OUTLOOK.EXE': '#32770',
  'OLK.EXE':     'Outlook Host',
};

function getOutlookProcessName(pid) {
  const hProc = win.OpenProcess(pid);
  if (!hProc) return null;
  const imagePath = win.QueryFullProcessImageNameW(hProc);
  win.CloseHandle(hProc);
  if (!imagePath) return null;
  const name = path.basename(imagePath).toUpperCase();
  return CLASS_BY_PROCESS[name] !== undefined ? name : null;
}

function findOutlookReminderWindow() {
  let found = null;

  win.EnumWindows((hwnd, _lParam) => {
    // 1. Must be visible
    if (!win.IsWindowVisible(hwnd)) return true;

    // 2. Title must contain "reminder"
    const title = win.GetWindowTextW(hwnd);
    if (!title.toLowerCase().includes('reminder')) return true;

    // 3 & 4. Process must be Outlook, and class must match that version's reminder class
    const pid         = win.GetWindowThreadProcessId(hwnd);
    const processName = getOutlookProcessName(pid);
    if (!processName) return true;

    const expectedClass = CLASS_BY_PROCESS[processName];
    const actualClass   = win.GetClassNameA(hwnd);
    if (actualClass !== expectedClass) return true;

    // Match — stop enumeration
    found = hwnd;
    return false;
  });

  return found;
}

module.exports = { findOutlookReminderWindow };
