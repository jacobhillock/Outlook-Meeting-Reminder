'use strict';

/**
 * debug-windows.js
 *
 * Dumps all visible top-level windows with their class name, title, and
 * owning process image name.
 *
 * Run this while the Outlook reminder popup is visible:
 *   node debug-windows.js
 *
 * Then look for the Outlook reminder row in the output.
 */

const path = require('path');
const win  = require('./src/winapi');

const rows = [];

win.EnumWindows((hwnd, _lParam) => {
  if (!win.IsWindowVisible(hwnd)) return true;

  const className = win.GetClassNameA(hwnd);
  const title     = win.GetWindowTextW(hwnd);

  const pid   = win.GetWindowThreadProcessId(hwnd);
  const hProc = win.OpenProcess(pid);

  let procName = '(unknown)';
  if (hProc) {
    const imagePath = win.QueryFullProcessImageNameW(hProc);
    win.CloseHandle(hProc);
    if (imagePath) procName = path.basename(imagePath);
  }

  rows.push({ className, title, pid, procName });
  return true;
});

// Sort: Outlook-related rows first
rows.sort((a, b) => {
  const aOut = a.procName.toUpperCase().includes('OUTLOOK') ? 0 : 1;
  const bOut = b.procName.toUpperCase().includes('OUTLOOK') ? 0 : 1;
  return aOut - bOut;
});

console.log('\n=== Visible top-level windows ===\n');
console.log('CLASS'.padEnd(32) + 'TITLE'.padEnd(50) + 'PROCESS');
console.log('-'.repeat(100));
for (const r of rows) {
  console.log(
    r.className.padEnd(32) +
    r.title.slice(0, 48).padEnd(50) +
    r.procName
  );
}
console.log(`\nTotal: ${rows.length} visible windows`);

