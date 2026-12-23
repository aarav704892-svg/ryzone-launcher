'use strict';
// Generates the 577 glyph costumes of the Host sprite: 6 colours x 96 slots (94 printable
// ASCII glyphs 33..126 + 2 blanks) plus the leading blank costume.

const fs = require('fs');
const path = require('path');
const S = require('./svgkit.js');
const L = require('./layout.js');

const OUT = path.join(__dirname, 'assets');
const CELL_W = L.CELL_W, CELL_H = L.CELL_H;
const BASELINE = 60;

function blankSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL_W}" height="${CELL_H}" viewBox="0 0 ${CELL_W} ${CELL_H}"></svg>`;
}

function glyphSvg(ch, color) {
  const f = S.font('mono');
  const p = f.getPath(ch, 0, BASELINE, L.FONT_PX);
  const d = p.toPathData(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL_W}" height="${CELL_H}" viewBox="0 0 ${CELL_W} ${CELL_H}"><path d="${d}" fill="${color}"/></svg>`;
}

function build() {
  fs.mkdirSync(OUT, { recursive: true });
  const blank = blankSvg();
  fs.writeFileSync(path.join(OUT, 'glyph-blank.svg'), blank);
  const chars = [];
  for (let code = 33; code <= 126; code++) chars.push(String.fromCharCode(code));

  const costumes = [];
  costumes.push({ name: 'blank', file: 'glyph-blank.svg' });
  for (let c = 0; c < L.COLORS.length; c++) {
    for (let j = 0; j < 96; j++) {
      if (j < 94) {
        const ch = chars[j];
        const name = 'g' + c + '_' + (33 + j);
        const file = 'glyph-' + c + '-' + (33 + j) + '.svg';
        fs.writeFileSync(path.join(OUT, file), glyphSvg(ch, L.COLORS[c]));
        costumes.push({ name, file });
      } else {
        costumes.push({ name: 'pad' + c + '_' + j, file: 'glyph-blank.svg' });
      }
    }
  }
  const meta = {
    cellW: CELL_W, cellH: CELL_H, baseline: BASELINE, fontPx: L.FONT_PX,
    advPerSize: L.ADV_PER_SIZE, chan: 96, chars, costumes
  };
  fs.writeFileSync(path.join(OUT, 'glyphs.json'), JSON.stringify(meta));
  return meta;
}

module.exports = { build };

if (require.main === module) {
  const m = build();
  console.log('glyphs:', m.costumes.length, 'costumes,', m.chars.length, 'chars');
}
