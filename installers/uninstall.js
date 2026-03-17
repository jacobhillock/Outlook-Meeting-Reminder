'use strict';

/**
 * uninstall.js
 *
 * Stops and removes the MeetingReminders Task Scheduler task.
 *
 * Run once (as Administrator if UAC is active):
 *   node uninstall.js
 */

const { execSync } = require('child_process');

const TASK_NAME = 'MeetingReminders';

// Stop the task if it is currently running
console.log(`Stopping task "${TASK_NAME}" (if running)...`);
try {
  execSync(`schtasks /End /TN "${TASK_NAME}"`, { stdio: 'pipe', shell: true });
} catch (_) {
  // Not running — fine to continue
}

// Delete the task
console.log(`Deleting task "${TASK_NAME}"...`);
try {
  execSync(`schtasks /Delete /TN "${TASK_NAME}" /F`, { stdio: 'inherit', shell: true });
  console.log(`Task "${TASK_NAME}" removed.`);
} catch (err) {
  console.error(`Failed to delete task. Make sure you are running as Administrator.`);
  process.exit(1);
}

// Kill any remaining node.exe process running main.js
const mainScript = require('path').resolve(__dirname, 'src', 'main.js').replace(/\\/g, '\\\\');
try {
  // wmic is available on all supported Windows versions; taskkill /FI is an alternative
  execSync(
    `wmic process where "name='node.exe' and CommandLine like '%main.js%'" call terminate`,
    { stdio: 'pipe', shell: true }
  );
  console.log('Running process terminated.');
} catch (_) {
  // No matching process — nothing to do
}
