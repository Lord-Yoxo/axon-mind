// Petit serveur du banc d'essai : fichiers statiques + POST /save?name=… (image en data URL) → harness/shots/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(root, 'harness', 'shots');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };
http
  .createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (req.method === 'POST' && u.pathname === '/savebin') {
      // Fichier brut (vidéo du bouton Filmer), rangé dans shots/.
      const name = (u.searchParams.get('name') || 'file.bin').replace(/[^\w.-]/g, '_');
      const parts = [];
      req.on('data', (c) => parts.push(c));
      req.on('end', () => {
        fs.writeFileSync(path.join(shots, name), Buffer.concat(parts));
        res.end('ok');
      });
      return;
    }
    if (req.method === 'POST' && u.pathname === '/save') {
      const name = (u.searchParams.get('name') || 'shot').replace(/[^\w.-]/g, '_');
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const b64 = body.replace(/^data:image\/\w+;base64,/, '');
        fs.writeFileSync(path.join(shots, name.endsWith('.png') ? name : name + '.png'), Buffer.from(b64, 'base64'));
        res.end('ok');
      });
      return;
    }
    const f = path.join(root, decodeURIComponent(u.pathname));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.statusCode = 404;
      return res.end('404');
    }
    res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(f).pipe(res);
  })
  .listen(8766, '127.0.0.1', () => console.log('harness server on 8766'));
