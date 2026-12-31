import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// Copies the hairstyle previews and builds the pinned Forma renderer into public/.
const entry = new URL('./prepare-forma.mjs', import.meta.url);
const publicDir = new URL('../public/', import.meta.url);
const result = spawnSync(process.execPath, [fileURLToPath(entry), fileURLToPath(publicDir), ...process.argv.slice(2)],
  { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
