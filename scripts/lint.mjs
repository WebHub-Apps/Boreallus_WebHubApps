// npm run lint
// Looks for small mistakes and for secret keys saved in a file by accident.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const problems = [];
// Every file Git knows about, plus new ones that aren't ignored
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\0').filter(name => /\.(m?js|css|html|md|json|example)$/.test(name));

// How real keys begin, for the services we use
const KEY = /\b(sk-[\w-]{16,}|sk_(live|test)_\w{8,}|sb_secret_\w{8,}|whsec_\w{8,}|re_\w{16,}|AIza[\w-]{20,}|pplx-\w{16,})/;

for (const file of files) {
  const isOurCode = /^(app|scripts|tests)\//.test(file);
  readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
    const where = `${file}:${index + 1}`;
    if (KEY.test(line)) problems.push(`${where} looks like it contains a secret key`);
    if (!isOurCode) return;
    if (/\s$/.test(line)) problems.push(`${where} has extra space at the end`);
    if (line.includes('\t')) problems.push(`${where} uses a tab instead of spaces`);
    if (file.startsWith('app/') && /console\.log|debugger/.test(line)) problems.push(`${where} has leftover test code`);
    if (file.endsWith('.html') && /\[[A-Z][^\]]*\]/.test(line)) problems.push(`${where} still has a [blank] to fill in`);
  });
}

problems.forEach(problem => console.error(problem));
console.log(`Lint: ${files.length} files read, ${problems.length} problems.`);
if (problems.length) process.exit(1);
