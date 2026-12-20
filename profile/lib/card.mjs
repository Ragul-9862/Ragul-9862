import fs from 'node:fs';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import { esc } from './util.mjs';

const require = createRequire(import.meta.url);
const fontDir = require.resolve('@fontsource/jetbrains-mono/package.json').replace(/package\.json$/, 'files/');
const FONTS = {
  400: fs.readFileSync(fontDir + 'jetbrains-mono-latin-400-normal.woff'),
  700: fs.readFileSync(fontDir + 'jetbrains-mono-latin-700-normal.woff'),
};

const KEYFRAMES = `
@keyframes pop{0%{opacity:0;transform:scale(0)}2.500%{opacity:1;transform:scale(1.200)}4.500%{opacity:1;transform:scale(1)}88%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(0)}}
@keyframes fade{0%{opacity:0}4%{opacity:1}88%{opacity:1}94%,100%{opacity:0}}
@keyframes drop{0%{opacity:0;transform:translateY(-40px)}4%{opacity:1;transform:translateY(0)}88%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}4%{opacity:1;transform:scaleX(1)}88%{opacity:1;transform:scaleX(1)}94%,100%{opacity:0;transform:scaleX(0)}}
@keyframes gy{0%{opacity:1;transform:scaleY(0)}6%{opacity:1;transform:scaleY(1)}88%{opacity:1;transform:scaleY(1)}94%,100%{opacity:0;transform:scaleY(1)}}
@keyframes gx{0%{opacity:1;transform:scaleX(0)}6%{opacity:1;transform:scaleX(1)}88%{opacity:1;transform:scaleX(1)}94%,100%{opacity:0;transform:scaleX(1)}}
@keyframes sw{0%,40%{opacity:0}44%{opacity:.7}52%,100%{opacity:0}}`;

/**
 * One SVG card. Elements get an animation class (pop, fade, drop, flip, gy, gx, sw)
 * and an optional delay in seconds. The finished card is the resting state.
 */
export class Card {
  constructor({ id, w, h, theme, colors, period = 12, title }) {
    this.id = id;
    this.w = w;
    this.h = h;
    this.theme = theme;
    this.c = {
      ...colors,
      lv: colors.squares,
      hot: theme === 'dark' ? colors.squares[4] : colors.squares[3],
    };
    this.lv = this.c.lv;
    this.hot = this.c.hot;
    this.period = period;
    this.title = title;
    this.body = [];
    this.chars = new Set('0123456789');
    this.delays = new Set();
  }

  cls(anim, delay = 0) {
    if (!anim) return '';
    const d = Math.round(delay * 20);
    this.delays.add(d);
    return `${anim} d${d}`;
  }

  add(markup) {
    this.body.push(markup);
    return this;
  }

  rect(x, y, w, h, { rx = 0, fill = 'none', stroke, sw = 1, anim, delay, extra = '' } = {}) {
    const k = this.cls(anim, delay);
    const r = (v) => +Number(v).toFixed(2);
    return this.add(
      `<rect${k ? ` class="p ${k}"` : ''} x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${rx ? ` rx="${rx}"` : ''} fill="${fill}"${
        stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''
      }${extra}/>`,
    );
  }

  text(x, y, str, { size = 14, weight = 400, fill = this.c.text, anchor, anim, delay, spans } = {}) {
    const content = spans ? spans.map((s) => s.t).join('') : str;
    for (const ch of content) this.chars.add(ch);
    const k = this.cls(anim, delay);
    const inner = spans
      ? spans.map((s) => `<tspan${s.fill ? ` fill="${s.fill}"` : ''}${s.weight ? ` font-weight="${s.weight}"` : ''}>${esc(s.t)}</tspan>`).join('')
      : esc(str);
    return this.add(
      `<text${k ? ` class="${k}"` : ''} x="${x}" y="${y}" font-size="${size}"${weight !== 400 ? ` font-weight="${weight}"` : ''} fill="${fill}"${
        anchor ? ` text-anchor="${anchor}"` : ''
      }${spans ? ' xml:space="preserve"' : ''}>${inner}</text>`,
    );
  }

  // Static empty squares drawn as one path.
  emptyPath(d, fill = this.c.lv[0]) {
    if (!d) return this;
    return this.add(`<path d="${d}" fill="${fill}" stroke="${fill}" stroke-width="2" stroke-linejoin="round"/>`);
  }

  // A rounded square that animates (cell with 1px inset like emptyPath for matching size).
  cell(x, y, s, fill, anim, delay, extra = '') {
    const k = this.cls(anim, delay);
    const r = (v) => +Number(v).toFixed(2);
    return this.add(
      `<rect${k ? ` class="p ${k}"` : ''} x="${r(x)}" y="${r(y)}" width="${r(s)}" height="${r(s)}" rx="${Math.max(1.5, s * 0.22).toFixed(1)}" fill="${fill}"${extra}/>`,
    );
  }

  sampleLabel(x = this.w - 24) {
    const t = 'Sample data';
    this.rect(x - 112, 20, 112, 24, { rx: 6, stroke: this.c.border, sw: 1.5 });
    return this.text(x - 56, 36, t, { size: 12, fill: this.c.muted, anchor: 'middle' });
  }

  async build() {
    const text = [...this.chars].join('');
    const faces = [];
    for (const wt of [400, 700]) {
      const buf = await subsetFont(FONTS[wt], text, { targetFormat: 'woff2' });
      faces.push(
        `@font-face{font-family:'JB';font-weight:${wt};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`,
      );
    }
    const delays = [...this.delays]
      .sort((a, b) => a - b)
      .map((d) => `.d${d}{animation-delay:${+(d / 20).toFixed(2)}s}`)
      .join('');
    const css = `${faces.join('')}
text{font-family:'JB',ui-monospace,SFMono-Regular,Menlo,monospace}
.p{transform-box:fill-box;transform-origin:center}
.gy{transform-box:fill-box;transform-origin:50% 0}
.gx{transform-box:fill-box;transform-origin:0 50%}
@media (prefers-reduced-motion:no-preference){
.pop,.fade,.drop,.flip,.gy,.gx,.sw{animation-duration:${this.period}s;animation-iteration-count:infinite;animation-timing-function:ease-out;animation-fill-mode:both}
.pop{animation-name:pop}.fade{animation-name:fade}.drop{animation-name:drop}.flip{animation-name:flip}.gy{animation-name:gy}.gx{animation-name:gx}.sw{animation-name:sw}
${delays}
${KEYFRAMES}
}`;
    const { w, h, c } = this;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(this.title)}">
<title>${esc(this.title)}</title>
<style>${css}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${c.card}" stroke="${c.border}" stroke-width="2"/>
${this.body.join('\n')}
</svg>
`;
  }
}
