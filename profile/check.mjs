// Checks every card: well-formed SVG (it must rasterize), no scripts, no outside files,
// no hover rules, an embedded font, a reduced-motion rule, and README images with alt text.
// Use --png <dir> to also save PNG snapshots of the finished (resting) cards.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'cards');
const pngIdx = process.argv.indexOf('--png');
const pngDir = pngIdx > -1 ? process.argv[pngIdx + 1] : null;
if (pngDir) fs.mkdirSync(pngDir, { recursive: true });

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
let bad = 0;
const fail = (f, msg) => {
  bad++;
  console.error(`FAIL ${f}: ${msg}`);
};

for (const f of files) {
  const svg = fs.readFileSync(path.join(dir, f), 'utf8');
  const m = svg.match(/<svg[^>]*\swidth="(\d+)"[^>]*\sheight="(\d+)"/);
  if (!m) fail(f, 'missing width/height');
  try {
    const out = await sharp(Buffer.from(svg)).png().toBuffer();
    const meta = await sharp(out).metadata();
    if (m && (meta.width !== +m[1] || meta.height !== +m[2])) fail(f, `size ${meta.width}x${meta.height} differs from header`);
    if (pngDir) fs.writeFileSync(path.join(pngDir, f.replace('.svg', '.png')), out);
  } catch (e) {
    fail(f, 'not a valid SVG: ' + e.message);
  }
  if (!svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')) fail(f, 'missing xmlns');
  if (/<script|<foreignObject|\son[a-z]+=/i.test(svg)) fail(f, 'contains script or event handler');
  if (/:hover/.test(svg)) fail(f, 'contains hover rule');
  if (/(href|src)="(?!data:)|url\((?!#|data:)/.test(svg.replace(/<a\s/g, ''))) fail(f, 'references an outside file');
  if (/@import|https?:\/\/(?!www\.w3\.org)/.test(svg)) fail(f, 'external URL');
  if (!/data:font\/woff2;base64,/.test(svg)) fail(f, 'font not embedded');
  if (!/prefers-reduced-motion:no-preference/.test(svg)) fail(f, 'animation is not behind prefers-reduced-motion');
  if (!/<title>[^<]+<\/title>/.test(svg)) fail(f, 'missing title');
  const tagOpen = (svg.match(/<(?!\/|\?|!)[^>]*[^/]>/g) || []).length;
  const tagClose = (svg.match(/<\/[^>]+>/g) || []).length;
  if (tagOpen !== tagClose) fail(f, `unbalanced tags (${tagOpen} open, ${tagClose} close)`);
}

// README: every card is referenced in light and dark, every <img> has alt text.
const readme = fs.readFileSync(path.join(here, '..', 'README.md'), 'utf8');
for (const img of readme.match(/<img [^>]*>/g) || []) if (!/alt="[^"]+"/.test(img)) fail('README.md', 'image without alt: ' + img.slice(0, 60));
for (const f of files) if (!readme.includes(`profile/cards/${f}`)) fail('README.md', `does not reference ${f}`);

console.log(`${files.length} SVG files checked, ${bad} problem${bad === 1 ? '' : 's'}.`);
process.exit(bad ? 1 : 0);
