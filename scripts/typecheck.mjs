// npm run typecheck
// This project uses plain JavaScript, not TypeScript. So this asks Node to read
// every script and stops if one has broken code.
import { spawnSync } from 'node:child_process';
import { listFiles } from './files.mjs';

const files = ['app', 'scripts', 'tests'].flatMap(folder => [...listFiles(folder, '.js'), ...listFiles(folder, '.mjs')]);
let broken = 0;
for (const file of files) {
  if (spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' }).status !== 0) broken++;
}
console.log(`Typecheck: ${files.length} scripts read, ${broken} broken.`);
if (broken) process.exit(1);
