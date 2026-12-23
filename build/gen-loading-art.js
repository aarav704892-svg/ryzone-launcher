'use strict';
// Stylized pixel-art "screenshots" for the packaged app's startup loading screen.
// Original blocky scenes drawn on a 48x30 cell grid (12 px cells -> 576x360), not
// Mojang assets. Used by package-app.js: the SVGs are embedded as data: URIs in
// the packaged resources/app/index.html loading screen.

const W = 48, H = 30, CELL = 12, PW = W * CELL, PH = H * CELL;

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function makeCanvas() {
  const g = new Array(H);
  for (let y = 0; y < H; y++) g[y] = new Array(W).fill(null);
  const api = {
    set(x, y, c) {
      x = Math.round(x); y = Math.round(y);
      if (c && x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c;
    },
    rect(x, y, w, h, c) {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) api.set(xx, yy, c);
    },
    stamp(x0, y0, rows, map) {
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          const ch = row[rx];
          if (ch === '.' || ch === ' ') continue;
          api.set(x0 + rx, y0 + ry, map[ch]);
        }
      });
    },
    runs() {
      // Horizontal runs with vertical merging so the SVG stays compact.
      const rects = [];
      let open = new Map();
      for (let y = 0; y < H; y++) {
        const next = new Map();
        let x = 0;
        while (x < W) {
          const c = g[y][x];
          if (!c) { x++; continue; }
          let x2 = x;
          while (x2 < W && g[y][x2] === c) x2++;
          const w = x2 - x, key = x + '|' + w + '|' + c;
          let r = open.get(key);
          if (r) { r.h++; next.set(key, r); }
          else { r = { x, y, w, h: 1, c }; rects.push(r); next.set(key, r); }
          x = x2;
        }
        open = next;
      }
      return rects;
    },
    toSvg(defs, extra) {
      const body = api.runs().map(r =>
        '<rect x="' + r.x * CELL + '" y="' + r.y * CELL + '" width="' + r.w * CELL + '" height="' + r.h * CELL + '" fill="' + r.c + '"/>'
      ).join('');
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + PW + '" height="' + PH + '" viewBox="0 0 ' + PW + ' ' + PH + '" shape-rendering="crispEdges">' +
        (defs ? '<defs>' + defs + '</defs>' : '') + body + (extra || '') + '</svg>';
    }
  };
  return api;
}

function glowDef(id, color, opacity) {
  return '<radialGradient id="' + id + '" cx="0.5" cy="0.5" r="0.5">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity="' + opacity + '"/>' +
    '<stop offset="0.55" stop-color="' + color + '" stop-opacity="' + (opacity * 0.4).toFixed(3) + '"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient>';
}

function blob(c, cx, cy, rx, ry, seed) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const r = hash(x * 7 + seed * 13, y * 11 + seed * 5);
      let col = '#FF8FA3';
      if (dy < -0.22 - 0.18 * dx) col = '#FFC2CC';
      if (dx < -0.3 && dy < 0.25) col = '#FFC2CC';
      if (dy < -0.5) col = '#FFE1E6';
      if (dy > 0.3 || dx > 0.42) col = '#E1526F';
      if (dy > 0.5 && dx > 0.15) col = '#C93A58';
      if (r > 0.9) col = '#FFE1E6';
      if (r < 0.055) col = '#D90429';
      if (d > 0.82) col = (r > 0.5 ? '#E1526F' : '#FF8FA3');
      c.set(x, y, col);
    }
  }
}

// 1) Overworld hills at sunset
function sunset() {
  const c = makeCanvas();
  const bands = ['#3D0F28', '#5C1230', '#84163A', '#B01C3E', '#D92342', '#F04A4F', '#FF7A59', '#FFA86B', '#FFD08A'];
  for (let y = 0; y <= 20; y++) {
    c.rect(0, y, W, 1, bands[Math.min(bands.length - 1, Math.floor(y / 21 * bands.length))]);
  }
  // blocky sun
  c.rect(32, 11, 8, 8, '#FFD166');
  c.rect(33, 12, 6, 6, '#FFE9A0');
  c.rect(35, 14, 3, 3, '#FFF8DC');
  // clouds lit pink from below
  c.rect(3, 5, 11, 1, '#FF9FB0'); c.rect(5, 4, 7, 1, '#FF9FB0'); c.rect(4, 6, 9, 1, '#FFC2CC');
  c.rect(20, 8, 12, 1, '#FF8CA0'); c.rect(23, 7, 6, 1, '#FF8CA0'); c.rect(21, 9, 10, 1, '#FFB3C0');
  c.rect(40, 4, 6, 1, '#FFA6B6'); c.rect(42, 3, 3, 1, '#FFA6B6'); c.rect(41, 5, 4, 1, '#FFC2CC');
  c.rect(13, 12, 9, 1, '#FF8093'); c.rect(15, 11, 5, 1, '#FF8093'); c.rect(14, 13, 7, 1, '#FFA6B6');
  // distant mountains
  const mountain = (cx, topY, halfW, color) => {
    for (let y = topY; y <= 21; y++) {
      const t = (y - topY) / Math.max(1, 21 - topY);
      const hw = Math.max(0, Math.round(halfW * t));
      for (let x = cx - hw; x <= cx + hw; x++) c.set(x, y, color);
    }
  };
  mountain(11, 14, 9, '#7A1B3D');
  c.rect(10, 14, 3, 1, '#FFB3C0'); c.rect(9, 15, 5, 1, '#FF8FA3');
  mountain(24, 17, 6, '#69203F');
  mountain(43, 16, 8, '#5E1230');
  c.rect(42, 16, 3, 1, '#FF9FB0'); c.rect(41, 17, 5, 1, '#FF8FA3');
  // ground
  c.rect(0, 21, W, 1, '#4CC06B');
  for (let x = 0; x < W; x++) if (hash(x, 21) > 0.5) c.set(x, 21, '#63D982');
  c.rect(0, 22, W, 1, '#3DA558');
  c.rect(0, 23, W, 7, '#8B5A3C');
  for (let y = 23; y < H; y++) for (let x = 0; x < W; x++) {
    const r = hash(x, y);
    if (r > 0.86) c.set(x, y, '#74472E');
    else if (r > 0.78) c.set(x, y, '#9B6845');
  }
  for (const x of [2, 5, 15, 18, 22, 26, 30, 36, 40, 44, 46]) c.set(x, 20, '#63D982');
  // tree
  c.rect(9, 17, 2, 5, '#5A3520'); c.set(9, 17, '#6B4226'); c.set(9, 18, '#6B4226');
  const canopy = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if ((x === x0 || x === x0 + w - 1) && (y === y0 || y === y0 + h - 1)) continue;
      const r = hash(x * 3 + 11, y * 5 + 7);
      let col = '#2E9E57';
      if (y <= y0 + Math.floor(h / 3) || x <= x0 + Math.floor(w / 3)) col = '#45C273';
      if (y >= y0 + h - Math.ceil(h / 3) || x >= x0 + w - Math.ceil(w / 3)) col = '#1E7442';
      if (r > 0.74) col = (col === '#45C273' ? '#7EE08F' : '#45C273');
      if (r < 0.12) col = '#1B6B3D';
      c.set(x, y, col);
    }
  };
  canopy(4, 12, 3, 3); canopy(13, 12, 3, 3); canopy(5, 9, 10, 8); canopy(7, 8, 6, 2);
  c.rect(0, 28, W, 2, '#74472E');
  return c.toSvg(glowDef('sunsetGlow', '#FFE9A0', 0.55),
    '<circle cx="432" cy="180" r="175" fill="url(#sunsetGlow)"/>');
}

// 2) Diamond mine
function mine() {
  const c = makeCanvas();
  const stone = ['#2B2036', '#32253F', '#372A45', '#281D32'];
  for (let ty = 0; ty * 3 < H; ty++) for (let tx = 0; tx * 4 < W; tx++) {
    c.rect(tx * 4, ty * 3, 4, 3, stone[Math.floor(hash(tx + 40, ty + 13) * stone.length)]);
  }
  // ore tiles
  const tile = (tx, ty, base, rows, cols) => {
    const x = tx * 4, y = ty * 3;
    c.rect(x, y, 4, 3, base);
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch !== '.') c.set(x + rx, y + ry, cols[ch]);
      }
    });
  };
  const D = { A: '#9BF6FF', B: '#2EC4D6' };
  const dRows = ['.AB.', 'B..B', '.BB.'];
  tile(5, 5, '#3A3A5C', dRows, D); tile(6, 5, '#353554', dRows, D); tile(5, 6, '#3A3A5C', dRows, D); tile(6, 6, '#353554', dRows, D);
  tile(9, 8, '#3A3A5C', dRows, D);
  const R = { A: '#FF5A6E', B: '#C81E3A' };
  const rRows = ['.AA.', 'B..B', '.BB.'];
  tile(3, 7, '#463A52', rRows, R); tile(4, 7, '#403550', rRows, R); tile(3, 8, '#463A52', rRows, R);
  // wooden support frame
  c.rect(1, 5, W - 2, 1, '#6B4226'); c.rect(1, 6, W - 2, 1, '#57341D');
  c.rect(2, 5, 3, 24, '#6B4226'); c.rect(3, 5, 1, 24, '#8A5A34');
  c.rect(43, 5, 3, 24, '#6B4226'); c.rect(43, 5, 1, 24, '#8A5A34');
  c.rect(1, 5, 3, 1, '#8A5A34'); c.rect(44, 5, 3, 1, '#8A5A34');
  // floor
  c.rect(5, 27, 38, 3, '#1D1526');
  for (let x = 5; x < 43; x++) if (hash(x, 27) > 0.55) c.set(x, 27, '#2A2035');
  for (let x = 5; x < 43; x++) if (hash(x, 29) > 0.7) c.set(x, 29, '#140E1B');
  // wall torch
  c.rect(5, 13, 2, 1, '#3B2C2B'); c.rect(5, 12, 2, 1, '#7A4A22'); c.rect(5, 11, 2, 1, '#9A6230');
  c.rect(5, 9, 2, 2, '#FFB347'); c.set(5, 9, '#FFE08A'); c.set(6, 6, '#FF7A4A'); c.set(6, 4, '#FFB347');
  // hanging lantern
  c.rect(23, 7, 1, 3, '#4A4055');
  c.rect(22, 10, 4, 1, '#6B4226'); c.rect(22, 11, 4, 2, '#FFC857'); c.rect(23, 11, 2, 2, '#FFE9A0');
  c.rect(21, 10, 1, 3, '#3B2C2B'); c.rect(26, 10, 1, 3, '#3B2C2B'); c.rect(22, 13, 4, 1, '#4A2E1B');
  // iron pickaxe
  c.stamp(30, 11, [
    '...HHHHHHH..',
    '.HHHHHHHHHH.',
    'HHH......HHH',
    'GH........HG',
    '.....hh.....',
    '.....hh.....',
    '....hh......',
    '....hh......',
    '...hh.......',
    '...hh.......',
    '..hh........',
    '..dh........'
  ], { H: '#DCE2EA', G: '#98A4B4', h: '#A9743F', d: '#7C5229' });
  return c.toSvg(glowDef('mineGlow', '#FFB347', 0.55) + glowDef('mineGlow2', '#FFD98A', 0.5),
    '<circle cx="72" cy="126" r="150" fill="url(#mineGlow)"/>' +
    '<circle cx="282" cy="150" r="150" fill="url(#mineGlow2)"/>');
}

// 3) Village at night
function night() {
  const c = makeCanvas();
  const sky = ['#0B0920', '#100D2B', '#151237', '#1B1643', '#221B50', '#2A2160'];
  for (let y = 0; y < 21; y++) c.rect(0, y, W, 1, sky[Math.min(sky.length - 1, Math.floor(y / 21 * sky.length))]);
  for (let i = 0; i < 76; i++) {
    const x = Math.floor(hash(i, 3) * W), y = Math.floor(hash(i, 9) * 19);
    const r = hash(i, 17);
    c.set(x, y, r > 0.8 ? '#FFF4D6' : r > 0.5 ? '#C9C2FF' : '#8C86D9');
  }
  // blocky moon
  c.rect(36, 3, 7, 7, '#FFF4D6'); c.rect(37, 4, 5, 5, '#FFE9A8');
  c.rect(38, 5, 2, 2, '#E8C97A'); c.rect(40, 7, 1, 1, '#E8C97A');
  // hills
  const hill = (cx, top, half, col) => {
    for (let y = top; y <= 21; y++) {
      const hw = Math.round(half * (y - top) / Math.max(1, 21 - top));
      for (let x = cx - hw; x <= cx + hw; x++) c.set(x, y, col);
    }
  };
  hill(8, 17, 12, '#1A1540'); hill(30, 18, 10, '#201A4A'); hill(44, 17, 9, '#171233');
  // ground
  c.rect(0, 21, W, 9, '#1D3F3C');
  c.rect(0, 21, W, 1, '#28584F');
  for (let y = 22; y < H; y++) for (let x = 0; x < W; x++) if (hash(x, y + 50) > 0.8) c.set(x, y, '#244A46');
  for (let x = 0; x < W; x++) if (hash(x, 71) > 0.6) c.set(x, 21, '#327065');
  // path from house A down to the bottom right
  for (let y = 22; y < H; y++) {
    const xc = 17 + Math.round((y - 21) * 1.5);
    c.rect(xc - 2, y, 5, 1, '#7A665A');
    c.set(xc - 2, y, '#5E4F47'); c.set(xc + 2, y, '#5E4F47');
    if (hash(y, 5) > 0.55) c.set(xc - 1 + Math.floor(hash(y, 8) * 3), y, '#93807A');
  }
  // house A
  const roofRows = [[16, 3], [14, 7], [12, 11], [10, 15], [8, 19]];
  roofRows.forEach((r, i) => c.rect(r[0], 10 + i, r[1], 1, i % 2 ? '#962B43' : '#7C2237'));
  c.rect(16, 10, 3, 1, '#C2485C');
  c.rect(10, 15, 15, 7, '#A97B4F');
  c.rect(10, 15, 15, 1, '#B98A5C');
  c.rect(11, 17, 13, 1, '#8E643E'); c.rect(11, 20, 13, 1, '#8E643E');
  for (const [x, y] of [[10, 15], [10, 16], [10, 17], [10, 18], [10, 19], [10, 20], [10, 21], [24, 15], [24, 16], [24, 17], [24, 18], [24, 19], [24, 20], [24, 21]]) c.set(x, y, '#8C8C99');
  for (let y = 16; y < 21; y += 2) { c.set(11, y, '#6F6F7C'); c.set(23, y + 1, '#6F6F7C'); }
  // door
  c.rect(16, 17, 3, 5, '#4A2E1B'); c.rect(16, 17, 3, 1, '#6B4226'); c.set(18, 19, '#FFC857');
  // windows A
  c.rect(12, 16, 3, 3, '#FFC857'); c.rect(13, 16, 1, 3, '#4A2E1B'); c.rect(12, 17, 3, 1, '#4A2E1B');
  c.rect(20, 16, 3, 3, '#FFC857'); c.rect(21, 16, 1, 3, '#4A2E1B'); c.rect(20, 17, 3, 1, '#4A2E1B');
  c.set(12, 16, '#FFE08A'); c.set(20, 16, '#FFE08A');
  // house B
  [[34, 3], [32, 7], [31, 9], [30, 11]].forEach((r, i) => c.rect(r[0], 13 + i, r[1], 1, i % 2 ? '#8A2740' : '#6E1F33'));
  c.rect(30, 17, 11, 5, '#8E6A46');
  c.rect(30, 17, 11, 1, '#A07B54'); c.rect(31, 19, 9, 1, '#77563A');
  c.rect(30, 17, 1, 5, '#7D7D8A'); c.rect(40, 17, 1, 5, '#7D7D8A');
  c.rect(32, 18, 3, 2, '#FFC857'); c.rect(33, 18, 1, 2, '#4A2E1B'); c.set(32, 18, '#FFE08A');
  c.rect(37, 19, 2, 3, '#3D2516'); c.set(38, 20, '#FFC857');
  // tree silhouette right
  c.rect(44, 17, 2, 5, '#3A2A22');
  for (let y = 12; y <= 17; y++) for (let x = 41; x <= 47; x++) {
    const dx = (x - 44.5) / 4, dy = (y - 14.5) / 3.2;
    if (dx * dx + dy * dy <= 1) c.set(x, y, hash(x, y) > 0.5 ? '#16302F' : '#1E423C');
  }
  // lamp posts
  c.rect(21, 18, 1, 4, '#2A2030'); c.rect(20, 17, 3, 1, '#3B2C3B'); c.rect(21, 15, 1, 2, '#FFD166'); c.set(21, 15, '#FFF1B8');
  c.rect(29, 22, 1, 3, '#2A2030'); c.rect(28, 21, 3, 1, '#3B2C3B'); c.rect(29, 19, 1, 2, '#FFD166'); c.set(29, 19, '#FFF1B8');
  return c.toSvg(
    glowDef('nightMoon', '#FFF4D6', 0.4) + glowDef('nightAmber', '#FFC857', 0.42),
    '<circle cx="474" cy="78" r="165" fill="url(#nightMoon)"/>' +
    '<circle cx="162" cy="210" r="105" fill="url(#nightAmber)"/>' +
    '<circle cx="258" cy="210" r="105" fill="url(#nightAmber)"/>' +
    '<circle cx="402" cy="228" r="90" fill="url(#nightAmber)"/>' +
    '<circle cx="258" cy="186" r="90" fill="url(#nightAmber)"/>' +
    '<circle cx="354" cy="240" r="80" fill="url(#nightAmber)"/>');
}

// 4) Cherry grove
function grove() {
  const c = makeCanvas();
  const sky = ['#FFE9EB', '#FFE2E5', '#FFD9DE', '#FFD1D6', '#FFC8D0', '#FFC0CA'];
  for (let y = 0; y < 21; y++) c.rect(0, y, W, 1, sky[Math.min(sky.length - 1, Math.floor(y / 21 * sky.length))]);
  // clouds
  c.rect(4, 4, 10, 1, '#FFFFFF'); c.rect(6, 3, 6, 1, '#FFFFFF'); c.rect(5, 5, 8, 1, '#FFF1F1');
  c.rect(25, 6, 11, 1, '#FFFFFF'); c.rect(27, 5, 6, 1, '#FFFFFF'); c.rect(26, 7, 9, 1, '#FFF1F1');
  c.rect(38, 9, 8, 1, '#FFFFFF'); c.rect(40, 8, 4, 1, '#FFFFFF'); c.rect(39, 10, 6, 1, '#FFF1F1');
  // distant pink hills
  const hill = (cx, top, half, col) => {
    for (let y = top; y <= 20; y++) {
      const hw = Math.round(half * (y - top) / Math.max(1, 20 - top));
      for (let x = cx - hw; x <= cx + hw; x++) c.set(x, y, col);
    }
  };
  hill(26, 15, 11, '#F3A6BC'); hill(41, 15, 10, '#EC96AF'); hill(12, 17, 11, '#F7B8C9');
  // grass
  c.rect(0, 20, W, 10, '#57B36A');
  for (let y = 20; y < H; y++) for (let x = 0; x < W; x++) {
    const r = hash(x + 7, y + 31);
    if (y >= 25) { if (r > 0.62) c.set(x, y, '#4B9E5E'); if (r > 0.9) c.set(x, y, '#3F8B52'); }
    else if (r > 0.78) c.set(x, y, '#6FCB80');
    if (y >= 21 && r > 0.94) c.set(x, y, r > 0.97 ? '#FFC2CC' : '#FF9FB0');
  }
  // pond
  const pond = (y, x1, x2, col) => c.rect(x1, y, x2 - x1 + 1, 1, col);
  pond(23, 6, 10, '#FFE4C4');
  pond(24, 4, 12, '#57B36A'); c.rect(5, 24, 6, 1, '#7FC8F8');
  pond(25, 2, 14, '#57B36A'); c.rect(3, 25, 10, 1, '#7FC8F8');
  pond(26, 3, 13, '#57B36A'); c.rect(4, 26, 8, 1, '#7FC8F8');
  pond(27, 5, 11, '#57B36A'); c.rect(6, 27, 4, 1, '#7FC8F8');
  // water detail
  for (const [x, y, col] of [[5, 25, '#BFE9FF'], [9, 25, '#BFE9FF'], [6, 26, '#BFE9FF'], [7, 25, '#FFC2CC'], [8, 25, '#FF9FB0'], [7, 26, '#FF9FB0'], [10, 26, '#9AD8FF']]) c.set(x, y, col);
  // tree 1 (left, big)
  c.rect(8, 20, 5, 1, '#4A2433'); c.rect(9, 14, 3, 7, '#4A2433'); c.rect(9, 14, 1, 7, '#6B3A45'); c.set(11, 16, '#361A26'); c.set(11, 18, '#361A26');
  blob(c, 8, 11, 6.5, 4.2, 2);
  blob(c, 10, 8, 8.5, 5.6, 1);
  blob(c, 5.5, 11, 4.4, 3.4, 3);
  blob(c, 15, 11.5, 4.6, 3.2, 4);
  blob(c, 10, 4.9, 5, 2.6, 5);
  // tree 2 (right)
  c.rect(35, 19, 4, 2, '#4A2433'); c.rect(35, 15, 3, 5, '#4A2433'); c.rect(35, 15, 1, 5, '#6B3A45'); c.set(37, 17, '#361A26');
  blob(c, 36.5, 11, 6.4, 4.2, 6);
  blob(c, 36.5, 11, 7.4, 4.8, 7);
  blob(c, 32, 13.5, 4, 3, 8);
  blob(c, 41, 13.5, 4.2, 3.2, 9);
  blob(c, 36.5, 8, 4.4, 2.4, 10);
  // falling petals
  for (const [x, y, col] of [[20, 6, '#FFC2CC'], [23, 9, '#FFFFFF'], [26, 3, '#FF9FB0'], [29, 12, '#FFC2CC'], [18, 15, '#FFFFFF'], [24, 16, '#FF9FB0'], [14, 3, '#FFFFFF'], [31, 7, '#FFC2CC'], [43, 4, '#FFFFFF'], [45, 16, '#FF9FB0'], [3, 8, '#FFC2CC'], [2, 17, '#FFFFFF'], [21, 19, '#FFC2CC'], [27, 18, '#FFFFFF']]) c.set(x, y, col);
  return c.toSvg(glowDef('groveGlow', '#FFFFFF', 0.5),
    '<circle cx="480" cy="72" r="210" fill="url(#groveGlow)"/>');
}

function scenes() {
  return [
    { name: 'sunset', label: 'Overworld Sunset', svg: sunset() },
    { name: 'mine', label: 'Diamond Mine', svg: mine() },
    { name: 'night', label: 'Village Night', svg: night() },
    { name: 'grove', label: 'Cherry Grove', svg: grove() }
  ];
}

module.exports = { scenes };

if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const out = path.join(__dirname, 'preview-loading');
  fs.mkdirSync(out, { recursive: true });
  const list = scenes();
  for (const s of list) {
    fs.writeFileSync(path.join(out, s.name + '.svg'), s.svg);
    console.log(s.name, s.svg.length, 'bytes');
  }
  fs.writeFileSync(path.join(out, 'index.html'),
    '<body style="margin:0;background:#8F0B20;display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:16px;width:1280px;height:720px;box-sizing:border-box">' +
    list.map(s => '<figure style="margin:0;background:#fff;padding:8px 8px 0;border-radius:10px"><img src="' + s.name + '.svg" style="display:block;width:100%;border-radius:5px"><figcaption style="font:800 10px Segoe UI;letter-spacing:1.4px;color:#7F1024;padding:8px;text-align:center;text-transform:uppercase">' + s.label + '</figcaption></figure>').join('') +
    '</body>');
}
