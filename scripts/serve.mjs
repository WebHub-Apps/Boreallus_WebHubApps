// Runs the app on your own computer: npm run dev
// It copies the two things Vercel does for us: it sends the files in app/,
// and it runs the functions in app/api/.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = resolve(import.meta.dirname, '../app');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

async function answer(method, path) {
  // Only simple names such as /api/health. Files that start with "_" are private.
  const name = path.match(/^\/api\/([a-z][a-z0-9-]*)$/)?.[1];
  if (name && existsSync(`${APP}/api/${name}.mjs`)) {
    const file = await import(pathToFileURL(`${APP}/api/${name}.mjs`));
    if (!file[method]) return new Response('Method not allowed', { status: 405 });
    return file[method](new Request(`http://localhost${path}`, { method }));
  }
  const file = resolve(APP, `.${path === '/' ? '/index.html' : path}`);
  const isPublic = file.startsWith(APP + sep) && !path.startsWith('/api') && TYPES[extname(file)];
  if (!isPublic || !existsSync(file)) return new Response('Not found', { status: 404 });
  return new Response(await readFile(file), { headers: { 'Content-Type': TYPES[extname(file)] } });
}

export function startServer(port) {
  const server = createServer(async (request, response) => {
    let result;
    try {
      result = await answer(request.method, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    } catch {
      result = new Response('Something went wrong', { status: 500 });
    }
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(Buffer.from(await result.arrayBuffer()));
  });
  // 127.0.0.1 means only this computer can open it
  return new Promise(ready => server.listen(port, '127.0.0.1', () => ready(server)));
}

// Start right away when this file is run directly, but not when a test borrows it
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await startServer(Number(process.env.PORT) || 3000);
  console.log(`Boreallis is running at http://localhost:${server.address().port}`);
}
