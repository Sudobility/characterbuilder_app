import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const local = new URL('../../characterbuilder_ui/scripts/prepare-forma.mjs', import.meta.url);
const entry = existsSync(local) ? local : new URL(import.meta.resolve('@sudobility/characterbuilder_ui/prepare-forma'));
const publicDir = new URL('../public/', import.meta.url);
const result = spawnSync(process.execPath, [fileURLToPath(entry), fileURLToPath(publicDir), ...process.argv.slice(2)],
  { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
