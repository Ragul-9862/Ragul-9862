import { clean, wrap, fit, shortHash, ramp, sq, seeded, num, fmtDate } from './util.mjs';
import { pixelText } from './pixelfont.mjs';
import { iconFor, drawIcon } from './icons.mjs';
import { streaks, languagePercents } from './data.mjs';

const heading = (c, title, sub) => {
  c.text(40, 54, title, { size: 24, weight: 700, anim: 'fade', delay: 0 });
  if (sub) c.text(40, 78, sub, { size: 13, fill: c.c.muted, anim: 'fade', delay: 0.1 });
};

// ---------------------------------------------------------------- 1. header
export function header(c, { cfg, photo }) {
  const lv = c.lv;
  const shades = ramp(lv[1], lv[4], 7);

  // Photo: 40x40 grid. Dark mode: bright = strong shade. Light mode flips it: dark = strong shade.
  const P = 9;
  const S = 7.5;
  let empty = '';
  photo.grid.forEach((row, y) =>
    row.forEach((v, x) => {
      const px = 30 + x * P;
      const py = 30 + y * P;
      if (v < 0) {
        empty += sq(px, py, S);
        return;
      }
      const k = Math.round((c.theme === 'dark' ? v : 1 - v) * 6);
      c.cell(px, py, S, shades[k], 'pop', (x + y) * 0.03);
    }),
  );
  const photoEmpty = empty;

  // Right: random contribution graph with the name in 5x7 pixels.
  const COLS = 51;
  const ROWS = 12;
  const GP = 16;
  const GS = 13;
  const gx0 = 430;
  const gy0 = 36;
  const name = pixelText(cfg.name);
  const offC = Math.max(0, Math.floor((COLS - name.cols) / 2));
  const offR = 2;
  const nameSet = new Set(name.cells.map(([x, y]) => `${x + offC},${y + offR}`));
  const rnd = seeded('header-graph');
  const weights = [0.5, 0.3, 0.2]; // faint shades only, so the name stands out
  let graphEmpty = photoEmpty;
  for (let cx = 0; cx < COLS; cx++) {
    for (let cy = 0; cy < ROWS; cy++) {
      const r = rnd();
      let lvl = 0;
      for (let acc = 0, i = 0; i < weights.length; i++) {
        acc += weights[i];
        if (r < acc) {
          lvl = i;
          break;
        }
      }
      const x = gx0 + cx * GP;
      const y = gy0 + cy * GP;
      const isName = nameSet.has(`${cx},${cy}`);
      if (lvl === 0 || isName) graphEmpty += sq(x, y, GS);
      if (lvl > 0) c.cell(x, y, GS, lv[lvl], 'pop', cx * 0.025);
    }
  }
  // Static empty squares go first so animated squares draw on top.
  const body = c.body;
  c.body = [];
  c.emptyPath(graphEmpty);
  c.body.push(...body);

  for (let cx = 0; cx < COLS; cx++) {
    for (let cy = 0; cy < ROWS; cy++) {
      if (!nameSet.has(`${cx},${cy}`)) continue;
      const x = gx0 + cx * GP;
      const y = gy0 + cy * GP;
      const d = 1.4 + (cx - offC) * 0.04;
      c.cell(x, y, GS, c.hot, 'pop', d);
      c.cell(x, y, GS, '#FFFFFF', 'sw', d, ' opacity="0"');
    }
  }

  const lines = wrap(clean(cfg.role), 78);
  lines.forEach((l, i) => c.text(gx0, 292 + i * 26, l, { size: 17, weight: 700, anim: 'fade', delay: 3 }));
  let y = 292 + lines.length * 26 + 8;
  if (cfg.tagline) {
    c.text(gx0, y, cfg.tagline, { size: 14, fill: c.c.muted, anim: 'fade', delay: 3.2 });
    y += 36;
  }
  c.cell(gx0, y - 11, 11, c.hot, 'pop', 3.4);
  c.text(gx0 + 24, y, clean(cfg.location), { size: 15, anim: 'fade', delay: 3.4 });
}

// ---------------------------------------------------------------- 2. about
export function about(c, { cfg }) {
  c.cell(36, 30, 12, c.lv[1], 'pop', 0);
  c.cell(54, 30, 12, c.lv[2], 'pop', 0.1);
  c.cell(72, 30, 12, c.lv[3], 'pop', 0.2);
  c.text(104, 42, '$ git log --graph --oneline --decorate', { size: 16, fill: c.c.muted, anim: 'fade', delay: 0.1 });
  c.rect(30, 62, c.w - 60, 2, { fill: c.c.border });

  const step = 58;
  const y0 = 112;
  const items = cfg.about;
  const delay = (i) => 0.5 + i * 0.7;
  items.forEach((it, i) => {
    const base = y0 + i * step;
    const cy = base - 5;
    if (i < items.length - 1) {
      c.rect(54.5, cy + 8, 3, step - 16, { fill: c.lv[2], anim: 'gy', delay: delay(i) + 0.2 });
    }
    c.cell(48, cy - 8, 16, i === 0 ? c.hot : c.lv[2], 'pop', delay(i));
    const msg = clean(it.message);
    const hash = shortHash(msg + '|' + it.when);
    c.text(88, base, hash, { size: 15, fill: c.hot, weight: 700, anim: 'fade', delay: delay(i) });
    let mx = 88 + 7 * 9 + 18;
    if (i === 0) {
      c.text(mx, base, '', {
        size: 15,
        anim: 'fade',
        delay: delay(i),
        spans: [
          { t: '(', fill: c.c.muted },
          { t: 'HEAD', fill: c.hot, weight: 700 },
          { t: ' -> ', fill: c.c.muted },
          { t: 'main', fill: c.c.text, weight: 700 },
          { t: ')', fill: c.c.muted },
        ],
      });
      mx += 14 * 9 + 14;
    }
    const maxChars = Math.floor((1240 - 110 - mx) / 9);
    c.text(mx, base, fit(msg, maxChars), { size: 15, anim: 'fade', delay: delay(i) + 0.1 });
    c.text(1240, base, it.when, { size: 14, fill: c.c.muted, anchor: 'end', anim: 'fade', delay: delay(i) + 0.1 });
  });
}

// ---------------------------------------------------------------- 3. stack
export function stack(c, { cfg }) {
  heading(c, 'Tech stack', 'Tools I build with');
  const perRow = 8;
  const gap = 14;
  const tw = Math.floor((c.w - 80 - gap * (perRow - 1)) / perRow);
  const th = 120;
  cfg.stack.forEach((name, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = 40 + col * (tw + gap);
    const y = 100 + row * (th + gap);
    const d = i * 0.14;
    const k = c.cls('flip', d);
    const icon = drawIcon(iconFor(name), x + tw / 2 - 20, y + 20, 40, c.c.text);
    c.add(`<g class="p ${k}"><rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="10" fill="${c.lv[0]}" stroke="${c.c.border}" stroke-width="1.500"/>${icon}`);
    c.text(x + tw / 2, y + 92, name, { size: 14, anchor: 'middle', weight: 700 });
    c.add('</g>');
  });
}

// ---------------------------------------------------------------- 4. stats
export function stats(c, { data }) {
  heading(c, 'GitHub stats', 'Log scale, so small numbers still show');
  if (data.sample) c.sampleLabel();
  const items = [
    ['Commits', data.commits],
    ['PRs', data.prs],
    ['Issues', data.issues],
    ['Stars', data.stars],
    ['Repos', data.repos],
  ];
  const max = Math.max(...items.map((i) => i[1]), 1);
  const MAXB = 12;
  const base = 346;
  const step = (c.w - 60) / items.length;
  c.rect(30, base + 4, c.w - 60, 2, { fill: c.c.border });
  items.forEach(([label, n], t) => {
    const cx = 30 + step * (t + 0.5);
    const count = n <= 0 ? 0 : Math.max(1, Math.round((Math.log(n + 1) / Math.log(max + 1)) * MAXB));
    const d0 = t * 0.2;
    for (let j = 0; j < count; j++) {
      const lvl = 1 + Math.min(3, Math.floor((j / Math.max(count, 1)) * 4));
      c.rect(cx - 28, base - (j + 1) * 18 + 4, 56, 14, { rx: 3, fill: c.lv[lvl], anim: 'drop', delay: d0 + j * 0.06 });
    }
    const top = base - count * 18 - 4;
    c.text(cx, top, num(n), { size: 20, weight: 700, anchor: 'middle', anim: 'fade', delay: d0 + count * 0.06 + 0.25 });
    c.text(cx, base + 34, label, { size: 15, fill: c.c.muted, anchor: 'middle', anim: 'fade', delay: d0 });
  });
}

// ---------------------------------------------------------------- 5. languages
export function languages(c, { data }) {
  heading(c, 'Top languages', 'Each square is 1% of code');
  if (data.sample) c.sampleLabel();
  const list = languagePercents(data.languages);
  const colors = [c.lv[4], c.lv[3], c.lv[2], c.lv[1], c.c.muted];
  const P = 29;
  const S = 25;
  const x0 = 30;
  const y0 = 100;
  const flat = [];
  list.forEach((l, i) => {
    for (let k = 0; k < l.pct; k++) flat.push(i);
  });
  let empty = '';
  for (let i = 0; i < 100; i++) {
    const x = x0 + (i % 10) * P;
    const y = y0 + Math.floor(i / 10) * P;
    if (i < flat.length) c.cell(x, y, S, colors[Math.min(flat[i], 4)], 'pop', i * 0.026);
    else empty += sq(x, y, S);
  }
  const body = c.body;
  c.body = [];
  c.emptyPath(empty + [...Array(100).keys()].map((i) => sq(x0 + (i % 10) * P, y0 + Math.floor(i / 10) * P, S)).join(''));
  c.body.push(...body);
  list.forEach((l, i) => {
    const y = 130 + i * 46;
    const d = 0.4 + i * 0.4;
    c.cell(346, y - 15, 18, colors[Math.min(i, 4)], 'pop', d);
    c.text(376, y, fit(l.name, 14), { size: 16, anim: 'fade', delay: d });
    c.text(c.w - 30, y, `${l.pct}%`, { size: 16, weight: 700, anchor: 'end', anim: 'fade', delay: d });
  });
}

// ---------------------------------------------------------------- 6. streak
export function streak(c, { data }) {
  heading(c, 'Contributions', 'The last year, day by day');
  if (data.sample) c.sampleLabel(930);
  const st = streaks(data.calendar);
  const weeks = data.calendar.weeks;
  const all = st.days;
  const maxCount = Math.max(...all.map((d) => d.count), 1);
  const levelOf = (n) => (n <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((n / maxCount) * 4))));
  const P = 16;
  const S = 13;
  const x0 = 76;
  const y0 = 116;
  const pos = new Map();
  let empty = '';
  const cellsAnimated = [];
  weeks.forEach((w, col) => {
    w.forEach((d) => {
      const row = new Date(d.date + 'T00:00:00Z').getUTCDay();
      const x = x0 + col * P;
      const y = y0 + row * P;
      pos.set(d.date, [x, y]);
      const lvl = levelOf(d.count);
      empty += sq(x, y, S);
      if (lvl > 0) cellsAnimated.push([x, y, lvl, col]);
    });
  });
  c.emptyPath(empty);
  cellsAnimated.forEach(([x, y, lvl, col]) => c.cell(x, y, S, c.lv[lvl], 'pop', col * 0.03));

  // Month and weekday labels.
  let lastCol = -9;
  let lastMonth = -1;
  weeks.forEach((w, col) => {
    const m = new Date(w[0].date + 'T00:00:00Z');
    const mo = m.getUTCMonth();
    if (mo !== lastMonth && col - lastCol >= 3) {
      c.text(x0 + col * P, y0 - 10, m.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), { size: 11, fill: c.c.muted, anim: 'fade', delay: col * 0.03 });
      lastCol = col;
    }
    lastMonth = mo;
  });
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([t, r]) => c.text(x0 - 10, y0 + r * P + 11, t, { size: 11, fill: c.c.muted, anchor: 'end' }));

  // Longest streak lights up one day at a time.
  const L = st.longest;
  const per = L.len > 0 ? Math.min(0.07, 1.4 / L.len) : 0;
  for (let i = L.from; i >= 0 && i <= L.to; i++) {
    const p = pos.get(all[i].date);
    if (!p) continue;
    c.cell(p[0] - 1, p[1] - 1, S + 2, c.lv[3], 'pop', 2 + (i - L.from) * per, ` stroke="${c.c.text}" stroke-width="1.500"`);
  }

  // Legend and caption.
  const ly = y0 + 7 * P + 24;
  c.text(x0, ly + 10, 'Less', { size: 12, fill: c.c.muted });
  c.lv.forEach((col, i) => c.cell(x0 + 40 + i * 18, ly, 13, col));
  c.text(x0 + 40 + 5 * 18 + 6, ly + 10, 'More', { size: 12, fill: c.c.muted });
  c.cell(x0 + 230, ly - 1, 15, c.lv[3], undefined, undefined, ` stroke="${c.c.text}" stroke-width="1.500"`);
  c.text(x0 + 254, ly + 10, 'Longest streak', { size: 12, fill: c.c.muted });
  const cap = L.len ? `Longest streak: ${L.len} day${L.len === 1 ? '' : 's'}, ${fmtDate(L.start)} to ${fmtDate(L.end)}` : 'No streak yet';
  c.text(x0, ly + 52, cap, { size: 15, anim: 'fade', delay: 2 });

  // Numbers on the right.
  const first = all[0]?.date;
  const last = all[all.length - 1]?.date;
  const unit = (n) => `${num(n)} day${n === 1 ? '' : 's'}`;
  const boxes = [
    [num(data.calendar.total), 'Total contributions', first ? `${fmtDate(first)} to ${fmtDate(last)}` : ''],
    [unit(st.current.len), 'Current streak', st.current.len ? `${fmtDate(st.current.start)} to ${fmtDate(st.current.end)}` : 'No active streak'],
    [unit(L.len), 'Longest streak', L.len ? `${fmtDate(L.start)} to ${fmtDate(L.end)}` : ''],
  ];
  boxes.forEach(([big, label, dates], i) => {
    const y = 88 + i * 92;
    const d = 0.4 + i * 0.4;
    c.rect(960, y, 280, 84, { rx: 10, fill: c.lv[0], stroke: c.c.border, sw: 1.500, anim: 'fade', delay: d });
    c.text(980, y + 34, big, { size: 28, weight: 700, anim: 'fade', delay: d });
    c.text(980, y + 55, label, { size: 13, fill: c.c.muted, anim: 'fade', delay: d });
    c.text(980, y + 73, dates, { size: 12, fill: c.c.muted, anim: 'fade', delay: d });
  });
}

// ---------------------------------------------------------------- 7. projects
export function projectsHeading(c) {
  c.text(40, 56, 'Projects', { size: 28, weight: 700, anim: 'fade', delay: 0 });
  c.text(40, 84, 'Selected work. Click a card to open the repository.', { size: 14, fill: c.c.muted, anim: 'fade', delay: 0.2 });
  const rnd = seeded('projects-heading');
  for (let x = 0; x < 14; x++)
    for (let y = 0; y < 5; y++) {
      const lvl = Math.floor(rnd() * 5);
      const px = 1280 - 40 - 14 * 16 + x * 16;
      const py = 24 + y * 16;
      if (lvl) c.cell(px, py, 13, c.lv[lvl], 'pop', x * 0.06 + 0.2);
      else c.emptyPath(sq(px, py, 13));
    }
}

const LANG_COLORS = { TypeScript: '#3178C6', JavaScript: '#F1E05A', Python: '#3572A5', Java: '#B07219', HTML: '#E34C26', CSS: '#563D7C', Go: '#00ADD8', Rust: '#DEA584' };

export function project(c, { project: p, index }) {
  const d0 = index * 0.12;
  c.text(30, 56, fit(p.name, 28), { size: 22, weight: 700, anim: 'fade', delay: d0 });
  const col = LANG_COLORS[p.language] || c.hot;
  c.cell(30, 74, 12, col, 'pop', d0 + 0.2);
  c.text(52, 85, p.language, { size: 14, fill: c.c.muted, anim: 'fade', delay: d0 + 0.2 });
  wrap(clean(p.description), 62)
    .slice(0, 3)
    .forEach((l, i) => c.text(30, 126 + i * 24, l, { size: 15, anim: 'fade', delay: d0 + 0.4 + i * 0.1 }));
  let x = 30;
  p.tags.forEach((t, i) => {
    const w = t.length * 8.4 + 24;
    c.rect(x, 192, w, 28, { rx: 6, fill: c.lv[0], stroke: c.c.border, sw: 1.500, anim: 'pop', delay: d0 + 0.9 + i * 0.15 });
    c.text(x + w / 2, 211, t, { size: 13, anchor: 'middle', anim: 'fade', delay: d0 + 0.9 + i * 0.15 });
    x += w + 10;
  });
  const rnd = seeded('project-' + p.name);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) {
      const lvl = 1 + Math.floor(rnd() * 4);
      c.cell(630 - 30 - 4 * 16 + i * 16, 28 + j * 16, 13, c.lv[lvl], 'pop', d0 + i * 0.08 + 0.1);
    }
}

// ---------------------------------------------------------------- 8. links
export function link(c, { link: l, index }) {
  const d0 = index * 0.1;
  c.rect(20, 16, c.w - 40, c.h - 32, { rx: 10, fill: c.lv[0], stroke: c.c.border, sw: 1.500, anim: 'pop', delay: d0 });
  c.add(drawIcon(iconFor(l.id), 40, 29, 26, c.c.text));
  c.text(82, 50, l.label, { size: 17, weight: 700, anim: 'fade', delay: d0 + 0.3 });
  const rnd = seeded('link-' + l.id);
  for (let i = 0; i < 4; i++) {
    const lvl = 1 + Math.floor(rnd() * 4);
    c.cell(c.w - 40 - 4 * 11 + i * 11, c.h / 2 - 4, 8, c.lv[lvl], 'pop', d0 + 0.4 + i * 0.1);
  }
}

// ---------------------------------------------------------------- 9. footer
export function footer(c) {
  c.text(40, 54, '', { spans: [{ t: '$ ', fill: c.hot }, { t: 'git push origin main', fill: c.c.text }], size: 22, weight: 700, anim: 'fade', delay: 0.2 });
  const N = 44;
  const P = 26;
  const x0 = 40;
  const y0 = 84;
  const bar = ramp(c.lv[1], c.lv[4], N);
  let empty = '';
  for (let i = 0; i < N; i++) {
    empty += sq(x0 + i * P, y0, 22);
    c.cell(x0 + i * P, y0, 22, bar[i], 'pop', 0.8 + i * 0.05);
  }
  const body = c.body;
  c.body = [];
  c.emptyPath(empty);
  c.body.push(...body);
  c.cell(40, 135, 14, c.hot, 'pop', 3.2);
  c.text(66, 148, 'Everything up-to-date', { size: 20, weight: 700, anim: 'fade', delay: 3.2 });
}
