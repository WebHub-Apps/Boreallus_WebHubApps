// Runs the app on your own computer: npm run dev
// It copies what Vercel does for us: it sends the files in app/, runs the functions
// in app/api/, and follows the short addresses in app/vercel.json.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = resolve(import.meta.dirname, '../app');
const REWRITES = JSON.parse(readFileSync(`${APP}/vercel.json`)).rewrites;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// /app/:path* means /app and anything under it. :id means one word between slashes.
function followRewrites(path) {
  const rule = REWRITES.find(({ source }) => {
    const pattern = source.replace('/:path*', '(/.*)?').replace(/:\w+/g, '[^/]+');
    return new RegExp(`^${pattern}$`).test(path);
  });
  return rule?.destination ?? path;
}

async function answer(request) {
  const { method } = request;
  const path = followRewrites(decodeURIComponent(new URL(request.url).pathname));
  // Only simple names such as /api/health. Files that start with "_" are private.
  const name = path.match(/^\/api\/([a-z][a-z0-9-]*)$/)?.[1];
  if (name && existsSync(`${APP}/api/${name}.mjs`)) {
    const file = await import(pathToFileURL(`${APP}/api/${name}.mjs`));
    if (!file[method]) return new Response('Method not allowed', { status: 405 });
    return file[method](request);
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
      const hasBody = !['GET', 'HEAD'].includes(request.method);
      result = await answer(new Request(new URL(request.url, `http://${request.headers.host}`), {
        method: request.method,
        headers: request.headers,
        ...(hasBody && { body: Readable.toWeb(request), duplex: 'half' }),
      }));
    } catch {
      result = new Response('Something went wrong', { status: 500 });
    }
    const cookies = result.headers.getSetCookie(); // there can be more than one
    response.writeHead(result.status, { ...Object.fromEntries(result.headers), ...(cookies.length && { 'set-cookie': cookies }) });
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
