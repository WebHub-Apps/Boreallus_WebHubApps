// npm run build
// Plain HTML, CSS and JavaScript need no compiling. Vercel publishes app/ as it is.
// So this makes sure nothing is missing before it goes online.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { listFiles } from './files.mjs';

const problems = [];

// 1. Every file that a page or stylesheet asks for must exist
const pages = [...listFiles('app', '.html'), ...listFiles('app', '.css')];
for (const page of pages) {
  const links = readFileSync(page, 'utf8').matchAll(/(?:src|href)="([^"]+)"|url\(["']?([^"')]+)["']?\)/g);
  for (const [, link, url] of links) {
    const target = link ?? url;
    if (/^(https?:|mailto:|data:|#)/.test(target)) continue;
    if (!existsSync(resolve(dirname(page), target))) problems.push(`${page} asks for ${target}, which is missing`);
  }
}

// 2. Every server function must load, even with no keys, and answer at least one kind of request
const functions = listFiles('app/api', '.mjs').filter(file => !file.includes('/_'));
for (const file of functions) {
  try {
    const { GET, POST } = await import(pathToFileURL(resolve(file)));
    if (!GET && !POST) problems.push(`${file} has no GET or POST`);
  } catch (error) {
    problems.push(`${file} does not load: ${error.message}`);
  }
}

// 3. Every short address in vercel.json must lead to a function that exists
for (const { source, destination } of JSON.parse(readFileSync('app/vercel.json')).rewrites) {
  if (!existsSync(`app${destination}.mjs`)) problems.push(`vercel.json sends ${source} to ${destination}, which is missing`);
}

problems.forEach(problem => console.error(problem));
console.log(`Build: ${pages.length} pages and stylesheets, ${functions.length} server functions, ${problems.length} problems.`);
if (problems.length) process.exit(1);
