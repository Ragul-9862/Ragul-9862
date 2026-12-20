import fs from 'node:fs';
import sharp from 'sharp';

const N = 40;

// Returns { grid, placeholder }. grid[y][x] is -1 for background or a brightness 0..1.
export async function loadPhoto(file) {
  if (!file || !fs.existsSync(file)) return { grid: placeholder(), placeholder: true };

  // Crop square around the most detailed region (the face), then shrink to 40x40.
  const { data } = await sharp(file)
    .rotate()
    .resize(N, N, { fit: 'cover', position: sharp.strategy.attention, kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = (x, y) => [0, 1, 2].map((i) => data[(y * N + x) * 3 + i]);
  const lum = (x, y) => {
    const [r, g, b] = px(x, y);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  };

  // Background colour = average of the border pixels.
  const edge = [];
  for (let i = 0; i < N; i++) edge.push(px(i, 0), px(i, N - 1), px(0, i), px(N - 1, i));
  const bg = [0, 1, 2].map((k) => edge.reduce((s, p) => s + p[k], 0) / edge.length);
  const dist = (x, y) => Math.hypot(...px(x, y).map((v, k) => v - bg[k]));

  // Flood fill from the border through pixels close to the background colour.
  const THRESH = 42;
  const isBg = Array.from({ length: N }, () => Array(N).fill(false));
  const stack = [];
  for (let i = 0; i < N; i++) stack.push([i, 0], [i, N - 1], [0, i], [N - 1, i]);
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= N || y >= N || isBg[y][x] || dist(x, y) > THRESH) continue;
    isBg[y][x] = true;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  // Stretch brightness over the subject so all 7 shades get used.
  const vals = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!isBg[y][x]) vals.push(lum(x, y));
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.04)] ?? 0;
  const hi = vals[Math.floor(vals.length * 0.96)] ?? 1;
  const grid = Array.from({ length: N }, (_, y) =>
    Array.from({ length: N }, (_, x) =>
      isBg[y][x] ? -1 : Math.min(1, Math.max(0, (lum(x, y) - lo) / (hi - lo || 1))),
    ),
  );
  return { grid, placeholder: false };
}

// Simple head-and-shoulders silhouette with soft lighting.
function placeholder() {
  return Array.from({ length: N }, (_, y) =>
    Array.from({ length: N }, (_, x) => {
      const hx = (x - 19.5) / 9.5;
      const hy = (y - 15) / 11.5;
      const head = hx * hx + hy * hy <= 1;
      const sx = (x - 19.5) / 17;
      const sy = (y - 41) / 14;
      const body = sx * sx + sy * sy <= 1;
      if (!head && !body) return -1;
      const light = 0.5 + 0.45 * (-hx * 0.6 - (head ? hy : sy) * 0.4);
      return Math.min(1, Math.max(0.05, head ? light : light * 0.7));
    }),
  );
}
