// The page's own files: a fixed list, read once at start.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const TYPES = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8' };
const files = new Map(['map.js', 'numbers.js', 'load.js', 'figure.js', 'card.js', 'tidy.js', 'map.css', 'body.json'].map((name) => {
  const body = readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8');
  const etag = `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`;
  return [`/${name}`, { body, etag, type: TYPES[name.split('.')[1] as keyof typeof TYPES] }];
}));

export function file(request: Request, path: string): Response | null {
  const found = files.get(path);
  if (!found) return null;
  const headers = { 'content-type': found.type, etag: found.etag, 'cache-control': 'public, no-cache' };
  // Proxies may mark the tag as weak (W/) after compressing.
  return request.headers.get('if-none-match')?.replace(/^W\//, '') === found.etag
    ? new Response(null, { status: 304, headers })
    : new Response(found.body, { headers });
}
