import fs from 'node:fs';
import { seeded } from './util.mjs';

// Fixed sample so rendered files don't change from run to run. Shown with a "Sample data" label.
function sample() {
  const rnd = seeded('sample-data');
  const end = new Date('2025-12-27T00:00:00Z'); // a Saturday
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (52 * 7 + 6));
  const weeks = [];
  let streakLeft = 0;
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (streakLeft === 0 && rnd() < 0.05) streakLeft = 3 + Math.floor(rnd() * 14);
      let count = 0;
      if (streakLeft > 0) {
        streakLeft--;
        count = 1 + Math.floor(rnd() * 9);
      } else if (rnd() < 0.35) count = 1 + Math.floor(rnd() * 6);
      days.push({ date: dt.toISOString().slice(0, 10), count });
    }
    weeks.push(days);
  }
  const total = weeks.flat().reduce((s, d) => s + d.count, 0);
  return {
    sample: true,
    calendar: { total, weeks },
    commits: 842,
    prs: 64,
    issues: 21,
    stars: 37,
    repos: 18,
    followers: 12,
    languages: [
      { name: 'TypeScript', size: 480 },
      { name: 'JavaScript', size: 360 },
      { name: 'Python', size: 120 },
      { name: 'CSS', size: 90 },
      { name: 'HTML', size: 50 },
    ],
  };
}

export function loadData(file) {
  if (fs.existsSync(file)) {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { ...d, sample: false };
  }
  return sample();
}

// Longest and current streaks from the calendar (weeks of day lists).
export function streaks(calendar) {
  const days = calendar.weeks.flat().filter((d) => d.date).sort((a, b) => (a.date < b.date ? -1 : 1));
  let best = { len: 0, from: 0, to: -1 };
  let run = 0;
  days.forEach((d, i) => {
    run = d.count > 0 ? run + 1 : 0;
    if (run > best.len) best = { len: run, from: i - run + 1, to: i };
  });
  // Current streak: count back from the latest day; an empty today does not break it yet.
  let cur = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let curEnd = i;
  while (i >= 0 && days[i].count > 0) {
    cur++;
    i--;
  }
  return {
    days,
    longest: { len: best.len, start: days[best.from]?.date, end: days[best.to]?.date, from: best.from, to: best.to },
    current: { len: cur, start: cur ? days[curEnd - cur + 1].date : null, end: cur ? days[curEnd].date : null },
  };
}

// Top languages as whole percents that add up to 100, small ones grouped as Other.
export function languagePercents(languages, top = 4) {
  const total = languages.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  const main = languages.slice(0, top);
  const rest = languages.slice(top).reduce((s, l) => s + l.size, 0);
  const items = main.map((l) => ({ name: l.name, size: l.size }));
  if (rest) items.push({ name: 'Other', size: rest });
  const raw = items.map((l) => (l.size / total) * 100);
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((a, b) => a + b, 0);
  raw
    .map((v, i) => [v - Math.floor(v), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left-- > 0) pct[i]++;
    });
  return items.map((l, i) => ({ name: l.name, pct: pct[i] })).filter((l) => l.pct > 0);
}
