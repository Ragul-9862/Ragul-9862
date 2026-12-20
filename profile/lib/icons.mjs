import * as si from 'simple-icons';

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// Name in config -> simple-icons title, when they differ.
const ALIAS = { expressjs: 'express', reduxtoolkit: 'redux', nodejs: 'nodejs', nextjs: 'nextjs' };

const byTitle = new Map(Object.values(si).filter((i) => i && i.title && i.path).map((i) => [norm(i.title), i]));

// Simple line icons (24x24 grid) for logos simple-icons does not have.
const LINE = {
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V16M8 7.5v.01M12 16v-5.5M12 13c0-1.7 1-2.6 2.4-2.6S16.5 11.300 16.500 13V16"/>',
  instagram:
    '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.500 6.500v.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.500 7l8.500 6 8.500-6"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  github:
    '<path d="M9 19c-4 1.200-4-2-6-2.500m12 5v-3.500c0-1 .1-1.400-.5-2 2.800-.3 5.500-1.400 5.500-6a4.600 4.600 0 0 0-1.300-3.200 4.200 4.200 0 0 0-.1-3.200s-1.100-.3-3.500 1.300a12.300 12.300 0 0 0-6.200 0C6.500 2.800 5.400 3.100 5.400 3.100a4.200 4.200 0 0 0-.1 3.200A4.600 4.600 0 0 0 4 9.500c0 4.600 2.700 5.700 5.500 6-.6.600-.6 1.200-.5 2V22"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.500 5l-3 14"/>',
};

// Returns { path } (filled, simple-icons) or { line } (stroked inner markup).
export function iconFor(nameOrId) {
  const k = norm(nameOrId);
  if (LINE[nameOrId] && !byTitle.has(k)) return { line: LINE[nameOrId] };
  if (LINE[nameOrId] && ['mail', 'globe'].includes(nameOrId)) return { line: LINE[nameOrId] };
  const hit = byTitle.get(ALIAS[k] || k);
  if (hit) return { path: hit.path };
  return { line: LINE.code };
}

export function drawIcon(icon, x, y, size, color) {
  const s = +(size / 24).toFixed(4);
  const t = `translate(${x} ${y}) scale(${s})`;
  if (icon.path) return `<path transform="${t}" fill="${color}" d="${icon.path}"/>`;
  return `<g transform="${t}" fill="none" stroke="${color}" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round">${icon.line}</g>`;
}
