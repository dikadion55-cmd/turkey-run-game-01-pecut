// Gobble Run — local dev server (not part of the entry's game). Serves game/ on
// http://localhost:8080 so the game can be played and screenshotted in a desktop browser.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
};

const server = createServer((req, res) => {
  const raw = req.url.split('?')[0];
  const path = raw === '/' || raw === '' ? '/index.html' : decodeURIComponent(raw);
  const file = join(root, path);
  let isFile = false;
  try { isFile = existsSync(file) && statSync(file).isFile(); } catch (e) { isFile = false; }
  if (!file.startsWith(root) || !isFile) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});

server.listen(8080, () => {
  console.log('Gobble Run at http://localhost:8080');
});
