'use strict';
// Tiny SVG helper kit: converts text to vector paths with opentype.js so backdrops
// and glyph costumes don't depend on installed fonts.

const fs = require('fs');
const opentype = require('opentype.js');

const FONT_FILES = {
  regular: 'C:/Windows/Fonts/segoeui.ttf',
  semibold: 'C:/Windows/Fonts/seguisb.ttf',
  bold: 'C:/Windows/Fonts/segoeuib.ttf',
  mono: 'C:/Windows/Fonts/consolab.ttf'
};
const fontCache = {};
function font(name) {
  if (!fontCache[name]) {
    const buf = fs.readFileSync(FONT_FILES[name]);
    fontCache[name] = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  }
  return fontCache[name];
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function measure(text, size, fname, tracking) {
  fname = fname || 'regular';
  tracking = tracking || 0;
  const f = font(fname);
  let w = 0;
  const chars = Array.from(String(text));
  for (const ch of chars) w += f.getAdvanceWidth(ch, size) + tracking;
  return chars.length ? w - tracking : 0;
}

// Vector text as <path>. opts: font, fill, opacity, tracking, anchor (start|middle|end), stroke
function text(str, x, y, size, opts) {
  opts = opts || {};
  const fname = opts.font || 'regular';
  const f = font(fname);
  const tracking = opts.tracking || 0;
  const chars = Array.from(String(str));
  const adv = chars.map(ch => f.getAdvanceWidth(ch, size));
  let total = 0;
  for (const a of adv) total += a + tracking;
  if (chars.length) total -= tracking;
  let cx = x;
  if (opts.anchor === 'middle') cx = x - total / 2;
  else if (opts.anchor === 'end') cx = x - total;
  let d = '';
  for (let i = 0; i < chars.length; i++) {
    const p = f.getPath(chars[i], cx, y, size);
    d += p.toPathData(2);
    cx += adv[i] + tracking;
  }
  const fill = opts.fill || '#ffffff';
  const attrs = [`d="${d}"`, `fill="${fill}"`];
  if (opts.opacity != null && opts.opacity < 1) attrs.push(`opacity="${opts.opacity}"`);
  if (opts.stroke) attrs.push(`stroke="${opts.stroke}"`, `stroke-width="${opts.sw || 1}"`);
  return `<path ${attrs.join(' ')}/>`;
}

function wrap(textStr, maxWidth, size, fname, tracking) {
  const words = String(textStr).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (cur && measure(test, size, fname, tracking) > maxWidth) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function rect(x, y, w, h, o) {
  o = o || {};
  const attrs = [`x="${x}"`, `y="${y}"`, `width="${w}"`, `height="${h}"`];
  if (o.rx != null) attrs.push(`rx="${o.rx}"`);
  attrs.push(`fill="${o.fill || 'none'}"`);
  if (o.stroke) attrs.push(`stroke="${o.stroke}"`, `stroke-width="${o.sw == null ? 1 : o.sw}"`);
  if (o.opacity != null) attrs.push(`opacity="${o.opacity}"`);
  return `<rect ${attrs.join(' ')}/>`;
}

function circle(cx, cy, r, o) {
  o = o || {};
  const attrs = [`cx="${cx}"`, `cy="${cy}"`, `r="${r}"`, `fill="${o.fill || 'none'}"`];
  if (o.stroke) attrs.push(`stroke="${o.stroke}"`, `stroke-width="${o.sw == null ? 1 : o.sw}"`);
  if (o.opacity != null) attrs.push(`opacity="${o.opacity}"`);
  return `<circle ${attrs.join(' ')}/>`;
}

function line(x1, y1, x2, y2, o) {
  o = o || {};
  const attrs = [`x1="${x1}"`, `y1="${y1}"`, `x2="${x2}"`, `y2="${y2}"`, `stroke="${o.stroke || '#ffffff'}"`, `stroke-width="${o.sw == null ? 1 : o.sw}"`];
  if (o.cap) attrs.push(`stroke-linecap="${o.cap}"`);
  if (o.opacity != null) attrs.push(`opacity="${o.opacity}"`);
  return `<line ${attrs.join(' ')}/>`;
}

// 24x24 stroke icon
function icon(name, x, y, color, sw) {
  sw = sw || 1.9;
  const paths = {
    home: '<path d="M3 11 L12 3 L21 11"/><path d="M5.5 9.5 V20 H18.5 V9.5"/><path d="M10 20 V14.5 H14 V20"/>',
    versions: '<path d="M4 6.5 H6 M9.5 6.5 H20 M4 12 H6 M9.5 12 H20 M4 17.5 H6 M9.5 17.5 H15"/>',
    mods: '<path d="M13 2.5 L4.5 13.5 H11 L10 21.5 L19.5 10 H13 Z"/>',
    packs: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.4" cy="9.4" r="1.7"/><path d="M3.6 17.2 L9 12 L12.6 15.2 L16 11.6 L20.4 15.6"/>',
    appearance: '<rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><path d="M17 13 V21 M13 17 H21"/>',
    settings: '<path d="M4 7 H20 M4 12 H20 M4 17 H20"/><circle cx="9" cy="7" r="2.3" fill="none"/><circle cx="15" cy="12" r="2.3" fill="none"/><circle cx="8" cy="17" r="2.3" fill="none"/>',
    accounts: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21 C4.5 15, 19.5 15, 19.5 21"/>',
    console: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9 L11 12.5 L7 16 M12.5 16 H17"/>'
  };
  return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ''}</g>`;
}

module.exports = { font, esc, measure, text, wrap, rect, circle, line, icon };
