// Run after installing dependencies in all seven sibling checkouts.
// Rebuild local package outputs without publishing or mutating shared cache hardlinks.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, renameSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const project = (n) => resolve(root, 'characterbuilder_' + n);
const stages = {
  types: ['client', 'lib', 'ui', 'api', 'app', 'app_rn'],
  client: ['lib', 'ui', 'app', 'app_rn'],
  lib: ['ui', 'app', 'app_rn'],
  ui: ['app', 'app_rn'],
};
for (const [pkg, consumers] of Object.entries(stages)) {
  const source = project(pkg);
  if (
    spawnSync('bun', ['run', 'build'], { cwd: source, stdio: 'inherit' })
      .status !== 0
  )
    throw Error('Build failed: ' + pkg);
  for (const consumer of consumers) {
    const dest = join(
      project(consumer),
      'node_modules',
      '@sudobility',
      'characterbuilder_' + pkg
    );
    if (!existsSync(dest) || lstatSync(dest).isSymbolicLink()) continue;
    for (const part of pkg === 'ui' ? ['src', 'dist'] : ['dist']) {
      const folder = join(dest, part);
      if (existsSync(folder))
        renameSync(folder, folder + '.before-studio-' + Date.now());
      mkdirSync(folder, { recursive: true });
      cpSync(join(source, part), folder, { recursive: true });
    }
  }
}
