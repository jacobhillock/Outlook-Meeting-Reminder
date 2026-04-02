'use strict';

const { spawnSync } = require('child_process');
const path = require('path');

const uninstallScript = path.resolve(__dirname, 'uninstall.ps1');

const result = spawnSync(
  'powershell.exe',
  ['-ExecutionPolicy', 'Bypass', '-NoProfile', '-File', uninstallScript],
  { stdio: 'inherit' }
);

if (result.status !== 0) {
  process.exit(result.status || 1);
}
