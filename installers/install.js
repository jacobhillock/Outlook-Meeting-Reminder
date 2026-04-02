'use strict';

const { spawnSync } = require('child_process');
const path = require('path');

const installerScript = path.resolve(__dirname, 'install.ps1');

const result = spawnSync(
  'powershell.exe',
  ['-ExecutionPolicy', 'Bypass', '-NoProfile', '-File', installerScript],
  { stdio: 'inherit' }
);

if (result.status !== 0) {
  process.exit(result.status || 1);
}
