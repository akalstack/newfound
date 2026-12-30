import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { HEADERS } from '../src/site/headers.ts';

const ROOT = 'site-dist';
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
const port = Number(process.env.PORT ?? 4173);

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  let file = join(ROOT, normalize(decodeURIComponent(pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  const found = file.startsWith(ROOT) && existsSync(file);
  if (!found) file = join(ROOT, '404.html');
  for (const [pattern, headers] of Object.entries(HEADERS)) {
    if (pattern.endsWith('*') ? pathname.startsWith(pattern.slice(0, -1)) : pathname === pattern) for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  }
  if (!res.hasHeader('content-type')) res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
  res.writeHead(found ? 200 : 404);
  // A rebuild can remove the file while it is being read. End that request, not the preview.
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Preview ready on http://localhost:${port}`));
