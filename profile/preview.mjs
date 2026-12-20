// Local preview: light and dark side by side at GitHub's README width. Run: npm run preview
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 4173;
const READ_WIDTH = 888; // GitHub's README content width on desktop

function page() {
  const layout = JSON.parse(fs.readFileSync(path.join(here, 'data', 'layout.json'), 'utf8'));
  const section = (theme) =>
    `<section class="${theme}"><h2>${theme} mode</h2><div class="readme">` +
    layout
      .map((row) =>
        `<p>` +
        row
          .map((c) => {
            const img = `<img alt="${c.alt.replace(/"/g, '&quot;')}" src="/cards/${c.id}-${theme}.svg" width="${c.width}">`;
            return c.href ? `<a href="${c.href}" target="_blank" rel="noopener">${img}</a>` : img;
          })
          .join('\n') +
        `</p>`,
      )
      .join('\n') +
    `</div></section>`;
  return `<!doctype html><meta charset="utf-8"><title>Profile preview</title>
<style>
body{margin:0;font:14px system-ui,sans-serif;display:flex;flex-wrap:wrap;justify-content:center;gap:0}
section{padding:24px;box-sizing:border-box;min-width:${READ_WIDTH + 48}px;flex:1}
section.light{background:#fff;color:#1f2328}section.dark{background:#0d1117;color:#e6edf3}
h2{margin:0 0 16px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;opacity:.6}
.readme{width:${READ_WIDTH}px;margin:0 auto}.readme p{margin:0 0 16px}.readme img{vertical-align:top}
</style>${section('light')}${section('dark')}`;
}

http
  .createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/') {
      try {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page());
      } catch {
        res.writeHead(500).end('Run "npm run render" first.');
      }
      return;
    }
    const m = url.match(/^\/cards\/([\w-]+\.svg)$/);
    if (!m) return res.writeHead(404).end('Not found');
    const file = path.join(here, 'cards', m[1]);
    if (!fs.existsSync(file)) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(fs.readFileSync(file));
  })
  .listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}`));
