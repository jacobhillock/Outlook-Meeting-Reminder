'use strict';

/**
 * install.js
 *
 * Creates a Task Scheduler "At logon" task that starts meeting-reminders
 * automatically when you log in. Runs as the current user — no password
 * is required or stored anywhere.
 *
 * Run once (as Administrator if UAC is active):
 *   node install.js
 */

const { execSync } = require('child_process');
const path         = require('path');

const TASK_NAME = 'MeetingReminders';
const nodeExe   = process.execPath;
const mainScript = path.resolve(__dirname, 'src', 'main.js');

// Run via PowerShell -WindowStyle Hidden so no console window appears.
// Single-quote paths inside the -Command string to handle spaces safely.
const taskRun = `powershell.exe -WindowStyle Hidden -NonInteractive -Command \\"& '${nodeExe}' '${mainScript}'\\"`;

const cmd = [
  'schtasks',
  '/Create',
  `/TN "${TASK_NAME}"`,
  `/TR "${taskRun}"`,
  '/SC ONLOGON',
  '/RU ""',          // current user — no password stored
  '/RL HIGHEST',     // run with highest available privileges for this user
  '/F',              // overwrite if task already exists
].join(' ');

console.log(`Creating Task Scheduler task "${TASK_NAME}"...`);
console.log(`  Node  : ${nodeExe}`);
console.log(`  Script: ${mainScript}`);

try {
  execSync(cmd, { stdio: 'inherit', shell: true });
  console.log(`\nTask "${TASK_NAME}" created successfully.`);
} catch (err) {
  console.error(`\nFailed to create task. Make sure you are running as Administrator.`);
  process.exit(1);
}

// Start it immediately so you don't need to log off and back on
console.log(`\nStarting task now...`);
try {
  execSync(`schtasks /Run /TN "${TASK_NAME}"`, { stdio: 'inherit', shell: true });
  console.log('Task started. meeting-reminders is now running.');
} catch (err) {
  console.warn('Could not start the task immediately — it will start on next login.');
}
