'use strict';
// Red & White Edition backdrops, part 1: home, versions, mods, settings.

const K = require('./neon-kit.js');
const { L, S, W, H, LIME, CYAN, VIOLET, PINK, MAGENTA, TEAL, DEEP_ORANGE, WHITE, MUTED, BODY, DIM, INK, ACCENTS, label, mono, bold, button, pill, modChip, frame, panel, check } = K;
const ORANGE = K.AMBER;
const CARD_STROKE = '#FFD1D6';
const SHADOW = '#7F1024';

function home() {
  const p = frame('home', '// 01 - COMMAND DECK', 'HOME', 'SCRATCH-POWERED MINECRAFT LAUNCHER // TURBO CORE FOR LOW-END PCS');

  // ---- hero card (vivid red gradient)
  p.push(S.rect(266, 154, 988, 220, { rx: 26, fill: 'none', stroke: PINK, sw: 6, opacity: 0.20 }));
  p.push(S.rect(272, 160, 976, 208, { rx: 20, fill: '#7F1024', opacity: 0.22 }));
  p.push(S.rect(272, 156, 976, 208, { rx: 20, fill: 'url(#heroGrad)', stroke: 'url(#heroStroke)', sw: 2 }));
  p.push(S.rect(273, 157, 974, 62, { rx: 19, fill: 'url(#shineTop)' }));
  p.push(S.circle(1160, 260, 170, { fill: 'url(#glowCyan)' }));
  p.push(S.circle(1160, 260, 166, { fill: 'none', stroke: '#FFFFFF', sw: 1.2, opacity: 0.30 }));
  p.push(S.circle(1160, 260, 136, { fill: 'none', stroke: '#FFD6DA', sw: 1.2, opacity: 0.55 }));
  p.push(S.circle(1160, 260, 106, { fill: 'url(#glowGreen)' }));
  // decorative sparkles on the gradient
  for (const sp of [[760, 190, 4, '#FFFFFF'], [818, 330, 3, '#FFD6DA'], [930, 180, 3, '#FFFFFF'], [980, 340, 4, '#FFE4E6'], [700, 340, 3, '#FFFFFF']]) {
    p.push(S.circle(sp[0], sp[1], sp[2], { fill: sp[3], opacity: 0.85 }));
  }

  // red-and-white creeper "chunk" emblem
  p.push(S.rect(1052, 162, 194, 194, { rx: 26, fill: '#5A0A16', opacity: 0.60 }));
  p.push(S.rect(1052, 162, 194, 194, { rx: 26, fill: '#FFFFFF', opacity: 0.14, stroke: '#FFFFFF', sw: 1.6 }));
  const pat = ['00000000', '01100110', '01100110', '00011000', '00111100', '00100100', '00111100', '00000000'];
  const cs = 20, gap = 2, gx = 1062, gy = 172;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const on = pat[r][c] === '1';
      const x = gx + c * (cs + gap), y = gy + r * (cs + gap);
      if (on) {
        p.push(S.rect(x - 2, y - 2, cs + 4, cs + 4, { rx: 7, fill: r < 3 ? '#FFFFFF' : '#FFD6DA', opacity: 0.45 }));
        p.push(S.rect(x, y, cs, cs, { rx: 4, fill: r < 3 ? 'url(#cellOn)' : 'url(#cellOn2)' }));
      } else {
        p.push(S.rect(x, y, cs, cs, { rx: 4, fill: '#FFFFFF', opacity: 0.10 }));
      }
    }
  }
  // floating pixel accents around the emblem
  p.push(S.rect(1038, 182, 6, 6, { rx: 1.5, fill: '#FFFFFF' }));
  p.push(S.rect(1238, 148, 8, 8, { rx: 2, fill: '#FFD6DA' }));
  p.push(S.rect(1242, 334, 5, 5, { rx: 1.2, fill: '#FFFFFF' }));
  p.push(S.rect(1040, 340, 4, 4, { rx: 1, fill: '#FFD6DA' }));

  // wordmark
  p.push(S.text('RyZone', 306, 242, 62, { font: 'bold', fill: '#FFFFFF', tracking: -0.5 }));
  const w1 = S.measure('RyZone', 62, 'bold', -0.5);
  const lx = Math.round(306 + w1 + 15);
  p.push(S.text('Launcher', lx, 242, 62, { font: 'bold', fill: '#FFE1E4', tracking: -0.5 }));
  const w2 = S.measure('Launcher', 62, 'bold', -0.5);
  const bx = Math.round(lx + w2 + 14);
  check('home hero title', 'RyZone Launcher', 62, 'bold', 0.5, 730);
  p.push(S.rect(bx, 202, 56, 23, { rx: 11.5, fill: '#FFFFFF', stroke: '#FFD6DA', sw: 1.4 }));
  p.push(S.text('v2.1', bx + 28, 217.8, 10, { font: 'bold', fill: '#B3061F', tracking: 1.0, anchor: 'middle' }));
  const sub = 'SCRATCH-BUILT MINECRAFT LAUNCHER // TURBO CORE FOR LOW-END PCS';
  check('home hero sub', sub, 13, 'semibold', 0.8, 730);
  p.push(S.text(sub, 308, 278, 13, { font: 'semibold', fill: '#FFFFFF', tracking: 0.8, opacity: 0.94 }));
  let px = 308;
  const pills = [
    ['ANY VERSION', '#FFFFFF', '#FFFFFF', '#B3061F'],
    ['MODRINTH MODS', '#FFFFFF', '#FFFFFF', '#B3061F'],
    ['OFFLINE + MICROSOFT', '#FFFFFF', '#FFFFFF', '#B3061F'],
    ['TURBO FPS PACK', '#FFFFFF', '#FFFFFF', '#B3061F']
  ];
  for (const pl of pills) {
    const r = pill(px, 296, pl[0], pl[1], pl[2], pl[3]);
    p.push(r.svg);
    px += r.w + 10;
  }
  if (px > 1030) console.warn('WARN home pills overflow:', px);

  // ---- info cards (values drawn by Scratch)
  L.HOME_CARDS.forEach((c, i) => {
    const ac = ACCENTS[i];
    p.push(S.rect(c.x, 383, 238, 104, { rx: 16, fill: SHADOW, opacity: 0.12 }));
    p.push(S.rect(c.x, 380, 238, 104, { rx: 16, fill: 'url(#cardGrad)', stroke: CARD_STROKE, sw: 1.6 }));
    p.push(S.rect(c.x + 16, 380, 52, 4, { rx: 2, fill: ac }));
    p.push(label(c.label, c.x + 16, 407.5, ac));
    p.push(S.circle(c.x + 219, 403, 8.5, { fill: ac, opacity: 0.18 }));
    p.push(S.circle(c.x + 219, 403, 4, { fill: ac }));
    // tiny barcode detail (kept clear of the dynamic text area)
    for (let b = 0; b < 5; b++) {
      p.push(S.rect(c.x + 203 + b * 4.6, 459 + (b % 2), 2.2, 10 - (b % 2) * 3, { rx: 1, fill: ac, opacity: 0.55 }));
    }
  });

  // ---- PLAY button (label drawn by Scratch)
  p.push(S.rect(264, 498, 456, 118, { rx: 34, fill: 'none', stroke: CYAN, sw: 6, opacity: 0.34 }));
  p.push(S.rect(272, 510, 440, 104, { rx: 24, fill: SHADOW, opacity: 0.26 }));
  p.push(S.rect(272, 504, 440, 104, { rx: 24, fill: 'url(#limeBtn)', stroke: '#FFFFFF', sw: 2.4 }));
  p.push(S.rect(278, 509, 428, 40, { rx: 18, fill: '#ffffff', opacity: 0.34 }));
  p.push('<path d="M 632 504 L 678 504 L 642 608 L 596 608 Z" fill="#ffffff" opacity="0.22"/>');
  p.push('<path d="M 686 504 L 702 504 L 666 608 L 650 608 Z" fill="#ffffff" opacity="0.15"/>');
  p.push('<path d="M 354 536 L 386 554 L 354 572 Z" fill="#FFFFFF"/>');

  // ---- progress track
  p.push(S.rect(266, 618, 452, 22, { rx: 11, fill: 'none', stroke: PINK, sw: 5, opacity: 0.18 }));
  p.push(S.rect(272, 624, 440, 10, { rx: 5, fill: '#FFFFFF', stroke: '#FFB3BA', sw: 1.2 }));

  // ---- turbo stack panel
  p.push(panel(728, 504, 520, 186, { rx: 20, accent: PINK, fill: 'url(#panelGrad)', glow: PINK }));
  p.push(label('// TURBO STACK', 752, 531, MAGENTA));
  const row1 = [['SODIUM', PINK], ['LITHIUM', '#B3061F'], ['C2ME', ORANGE], ['SCALABLELUX', '#D90429']];
  const row2 = [['ENTITYCULLING', '#B3061F'], ['FERRITECORE', PINK], ['IMMEDIATELYFAST', '#FF5A63'], ['BADOPTIMIZATIONS', '#8F0B20']];
  let cx = 752;
  for (const c of row1) { const r = modChip(cx, 541, c[0], c[1]); p.push(r.svg); cx += r.w + 7; }
  if (cx - 7 > 1224) console.warn('WARN home stack row1 overflow', cx - 7);
  cx = 752;
  for (const c of row2) { const r = modChip(cx, 570, c[0], c[1]); p.push(r.svg); cx += r.w + 7; }
  if (cx - 7 > 1224) console.warn('WARN home stack row2 overflow', cx - 7);
  const tips = [
    ['01', 'PICK ANY VERSION IN VERSIONS - RELEASES, SNAPSHOTS, OLD BETA + ALPHA', PINK],
    ['02', 'ADD AN OFFLINE USERNAME OR SIGN IN WITH A MICROSOFT ACCOUNT', '#B3061F'],
    ['03', 'PRESS PLAY: TURBO PACK + LOW-END PROFILE AUTO-APPLY, GAME LAUNCHES', '#D90429']
  ];
  tips.forEach((t, i) => {
    const y = 622 + i * 21;
    p.push(bold(t[0], 752, y, 10.5, t[2], { tracking: 1.0 }));
    check('home tip ' + i, t[1], 11.8, 'regular', 0, 440);
    p.push(S.text(t[1], 780, y, 11.8, { font: 'regular', fill: BODY }));
  });
  return p.join('\n');
}

function versions() {
  const p = frame('versions', '// 02 - LIBRARY', 'VERSIONS', 'EVERY MINECRAFT VERSION - RELEASES, SNAPSHOTS, OLD BETA AND ALPHA');
  const chips = [
    ['ALL', 272, 90, PINK, '#FFFFFF', '#FFFFFF', '#FFB3BA'],
    ['RELEASES', 372, 124, DEEP_ORANGE, '#FFD6DA', '#FFF1F1', '#FF8A8A'],
    ['SNAPSHOTS', 506, 138, PINK, '#FFC2C7', '#FFE4E6', '#FF7B7B'],
    ['OLD VERSIONS', 654, 164, '#8F0B20', '#FFD1D6', '#FFFFFF', '#FFB3BA']
  ];
  for (const c of chips) {
    p.push(S.rect(c[1], 160, c[2], 42, { rx: 21, fill: SHADOW, opacity: 0.10 }));
    p.push(S.rect(c[1], 158, c[2], 42, { rx: 21, fill: c[5], stroke: c[6], sw: 1.8 }));
    p.push(S.circle(c[1] + 19, 179, 4, { fill: c[3] }));
    p.push(S.text(c[0], c[1] + c[2] / 2 + 7, 184.4, 12, { font: 'bold', fill: INK, tracking: 1.2, anchor: 'middle' }));
  }
  // search button
  p.push(S.rect(1005, 155, 246, 48, { rx: 24, fill: 'none', stroke: PINK, sw: 4, opacity: 0.25 }));
  p.push(S.rect(1008, 161, 240, 42, { rx: 21, fill: SHADOW, opacity: 0.22 }));
  p.push(S.rect(1008, 158, 240, 42, { rx: 21, fill: 'url(#searchGrad)', stroke: '#FFFFFF', sw: 1.8 }));
  p.push(S.rect(1012, 161, 232, 16, { rx: 8, fill: '#ffffff', opacity: 0.22 }));
  p.push(S.circle(1077.5, 176.5, 6.5, { fill: 'none', stroke: '#FFFFFF', sw: 2.2 }));
  p.push('<path d="M1082.5 181.5 L1088.5 187.5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>');
  p.push(S.text('SEARCH', 1104, 184.6, 12.5, { font: 'bold', fill: '#FFFFFF', tracking: 1.3 }));
  // rows
  for (let i = 0; i < 7; i++) {
    const y = L.VER_ROW_Y(i);
    p.push(S.rect(272, y + 3, 976, L.VER_ROW_H, { rx: 12, fill: SHADOW, opacity: 0.10 }));
    p.push(S.rect(272, y, 976, L.VER_ROW_H, { rx: 12, fill: 'url(#rowGrad)', stroke: CARD_STROKE, sw: 1.5 }));
    p.push(S.rect(282, y + 12, 4, 26, { rx: 2, fill: ACCENTS[i % 4] }));
    p.push(S.text(String(i + 1), 1234, y + 30, 11, { font: 'bold', fill: '#C98A92', anchor: 'end' }));
    p.push('<path d="M1209 ' + (y + 21) + ' L1214 ' + (y + 25) + ' L1209 ' + (y + 29) + '" fill="none" stroke="#E58A93" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>');
  }
  // bottom bar
  p.push(button(272, 644, 120, 48, 'PREV', 'navy', { rx: 12, glow: '#FFB3BA', shiftX: 8 }));
  p.push(button(404, 644, 120, 48, 'NEXT', 'violet', { rx: 12, glow: PINK, shiftX: -8 }));
  p.push('<path d="M296 660 L290 668 L296 676" fill="none" stroke="#B3061F" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
  p.push('<path d="M500 660 L506 668 L500 676" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
  // selected version pill
  p.push(S.rect(910, 646, 340, 48, { rx: 14, fill: 'none', stroke: PINK, sw: 4, opacity: 0.22 }));
  p.push(S.rect(912, 648, 336, 44, { rx: 12, fill: '#FFFFFF', stroke: '#FF8A8A', sw: 1.8 }));
  p.push(S.text('SELECTED VERSION:', 900, 674, 10.5, { font: 'bold', fill: DIM, tracking: 1.5, anchor: 'end' }));
  return p.join('\n');
}

// Picture slot on the left of a mod / resource pack row. The real Modrinth thumbnail is
// layered on top by the Electron shell; this is the frame plus a fallback glyph.
function thumbSlot(p, top, kind) {
  const T = L.ROW_THUMB;
  const x = T.x, y = top + T.yOff;
  p.push(S.rect(x, y, T.w, T.h, { rx: 11, fill: 'url(#thumbGrad)', stroke: '#FFB3BA', sw: 1.4 }));
  if (kind === 'pack') {
    p.push(S.circle(x + 17, y + 17, 4.6, { fill: '#FFFFFF', opacity: 0.9 }));
    p.push('<path d="M' + (x + 9) + ' ' + (y + 41) + ' L' + (x + 21) + ' ' + (y + 26) + ' L' + (x + 30) + ' ' + (y + 35) + ' L' + (x + 37) + ' ' + (y + 28) + ' L' + (x + 44) + ' ' + (y + 41) + ' Z" fill="#FFFFFF" opacity="0.9"/>');
  } else {
    p.push('<path d="M' + (x + 30) + ' ' + (y + 9) + ' L' + (x + 15) + ' ' + (y + 30) + ' H' + (x + 24) + ' L' + (x + 21) + ' ' + (y + 43) + ' L' + (x + 37) + ' ' + (y + 22) + ' H' + (x + 28) + ' Z" fill="#FFFFFF" opacity="0.92"/>');
  }
}

function mods() {
  const p = frame('mods', '// 03 - MOD FORGE', 'MODS & TURBO PACK', 'BROWSE MODRINTH FOR THE SELECTED VERSION - EACH MOD SHOWS ITS PICTURE - DEPENDENCIES AUTO-INSTALL');
  p.push(button(272, 188, 212, 44, 'SEARCH MODS', 'pink', { rx: 12, glow: PINK }));
  p.push(button(496, 188, 264, 44, 'INSTALL FPS PACK', 'lime', { rx: 12, glow: ORANGE }));
  p.push(button(772, 188, 160, 44, 'MODS FOLDER', 'navy', { rx: 12 }));
  p.push(button(944, 188, 140, 44, 'CLEAR MODS', 'danger', { rx: 12 }));
  p.push(S.text('FABRIC 1.14+', 1248, 214, 10, { font: 'bold', fill: DIM, tracking: 1.3, anchor: 'end' }));
  for (let i = 0; i < 5; i++) {
    const top = L.MOD_ROW_Y(i);
    p.push(S.rect(272, top + 3, 976, L.MOD_ROW_H, { rx: 12, fill: SHADOW, opacity: 0.10 }));
    p.push(S.rect(272, top, 976, L.MOD_ROW_H, { rx: 12, fill: 'url(#rowGrad)', stroke: CARD_STROKE, sw: 1.5 }));
    p.push(S.rect(280, top + 18, 4, 26, { rx: 2, fill: ACCENTS[i % 4] }));
    thumbSlot(p, top, 'mod');
    // decorative fabric pill between the text zone and the + ADD button
    p.push(S.rect(1016, top + 19, 88, 24, { rx: 12, fill: '#FFF1F1', stroke: '#FFB3BA', sw: 1.2 }));
    p.push(S.circle(1029, top + 31, 2.8, { fill: PINK }));
    p.push(S.text('FABRIC', 1064, top + 34.6, 8.6, { font: 'bold', fill: '#B3061F', tracking: 1.1, anchor: 'middle' }));
    const ax = L.MOD_ADD.x, ay = top + L.MOD_ADD.yOff, aw = L.MOD_ADD.w, ah = L.MOD_ADD.h;
    p.push(S.rect(ax, ay + 2, aw, ah, { rx: 10, fill: SHADOW, opacity: 0.20 }));
    p.push(S.rect(ax, ay, aw, ah, { rx: 10, fill: 'url(#limeBtn)', stroke: '#FFFFFF', sw: 1.6 }));
    p.push(S.rect(ax + 3, ay + 3, aw - 6, 13, { rx: 6, fill: '#ffffff', opacity: 0.32 }));
    p.push(S.text('+ ADD', ax + aw / 2, ay + 23.5, 11.5, { font: 'bold', fill: '#FFFFFF', tracking: 1.0, anchor: 'middle' }));
  }
  const note = 'MODS ARE STORED PER MINECRAFT VERSION - SWITCHING VERSIONS SWAPS THEM AUTOMATICALLY. TURBO PACK = SODIUM + C2ME + MORE.';
  check('mods note', note, 11.4, 'regular', 0, 960);
  p.push(S.text(note, 272, 678, 11.4, { font: 'regular', fill: MUTED }));
  return p.join('\n');
}

function packs() {
  const p = frame('packs', '// 04 - RESOURCE PACKS', 'RESOURCE PACKS', 'BROWSE MODRINTH RESOURCE PACKS - EACH PACK SHOWS ITS PICTURE - + ADD INSTALLS AND ENABLES IT IN MINECRAFT');
  const BTN_STYLE = { search: ['lime', PINK], top: ['pink', PINK], installed: ['amber', ORANGE], folder: ['navy', null] };
  for (const b of L.PACK_BTNS) {
    const st = BTN_STYLE[b.key] || ['navy', null];
    p.push(button(b.x, 188, b.w, 44, b.label, st[0], { rx: 12, glow: st[1] || undefined, size: 12.0, tracking: 1.0 }));
  }
  p.push(S.text('ZIP PACKS - ENABLED ON INSTALL', 1248, 214, 9.0, { font: 'bold', fill: DIM, tracking: 1.0, anchor: 'end' }));
  for (let i = 0; i < 5; i++) {
    const top = L.MOD_ROW_Y(i);
    p.push(S.rect(272, top + 3, 976, L.MOD_ROW_H, { rx: 12, fill: SHADOW, opacity: 0.10 }));
    p.push(S.rect(272, top, 976, L.MOD_ROW_H, { rx: 12, fill: 'url(#rowGrad)', stroke: CARD_STROKE, sw: 1.5 }));
    p.push(S.rect(280, top + 18, 4, 26, { rx: 2, fill: ACCENTS[i % 4] }));
    thumbSlot(p, top, 'pack');
    // decorative pack pill between the text zone and the row button
    p.push(S.rect(1016, top + 19, 88, 24, { rx: 12, fill: '#FFF1F1', stroke: '#FFB3BA', sw: 1.2 }));
    p.push(S.circle(1029, top + 31, 2.8, { fill: PINK }));
    p.push(S.text('PACK', 1064, top + 34.6, 8.6, { font: 'bold', fill: '#B3061F', tracking: 1.1, anchor: 'middle' }));
    // button body only: "+ ADD" / "REMOVE" is drawn by Scratch (packBtnN) so it can switch with the list mode
    const ax = L.MOD_ADD.x, ay = top + L.MOD_ADD.yOff, aw = L.MOD_ADD.w, ah = L.MOD_ADD.h;
    p.push(S.rect(ax, ay + 2, aw, ah, { rx: 10, fill: SHADOW, opacity: 0.20 }));
    p.push(S.rect(ax, ay, aw, ah, { rx: 10, fill: 'url(#limeBtn)', stroke: '#FFFFFF', sw: 1.6 }));
    p.push(S.rect(ax + 3, ay + 3, aw - 6, 13, { rx: 6, fill: '#ffffff', opacity: 0.32 }));
  }
  const note = 'RESOURCE PACKS WORK IN VANILLA AND FABRIC - THEY ARE NOT TIED TO ONE MINECRAFT VERSION. INSTALLED PACKS ARE ENABLED AUTOMATICALLY.';
  check('packs note', note, 11.4, 'regular', 0, 960);
  p.push(S.text(note, 272, 678, 11.4, { font: 'regular', fill: MUTED }));
  return p.join('\n');
}

function settings() {
  const p = frame('settings', '// 05 - CONTROL ROOM', 'SETTINGS', 'LOW-END TURBO TUNING, MEMORY, JAVA RUNTIME AND GAME FOLDER');

  // ---- memory card
  p.push(panel(272, 158, 488, 150, { accent: PINK, glow: PINK }));
  p.push(label('// MEMORY ALLOCATION', 296, 184, '#B3061F'));
  // minus (white / blush)
  p.push(S.rect(596, 202, 60, 58, { rx: 14, fill: SHADOW, opacity: 0.16 }));
  p.push(S.rect(596, 200, 60, 58, { rx: 14, fill: '#FFF1F1', stroke: '#FFB3BA', sw: 1.6 }));
  p.push(S.rect(613, 227, 26, 4, { rx: 2, fill: INK }));
  // plus (vivid red gradient)
  p.push(S.rect(668, 202, 60, 58, { rx: 14, fill: PINK, opacity: 0.22 }));
  p.push(S.rect(668, 200, 60, 58, { rx: 14, fill: 'url(#violetBtn)', stroke: '#FFFFFF', sw: 1.8 }));
  p.push(S.rect(671, 203, 54, 22, { rx: 10, fill: '#FFFFFF', opacity: 0.26 }));
  p.push(S.rect(685, 227, 26, 4, { rx: 2, fill: '#FFFFFF' }));
  p.push(S.rect(696, 216, 4, 26, { rx: 2, fill: '#FFFFFF' }));
  p.push(S.text('1024-2048 MB IS THE SWEET SPOT ON LOW-END PCS.', 296, 289, 10.5, { font: 'semibold', fill: MUTED, tracking: 0.5 }));
  for (let i = 0; i < 24; i++) p.push(S.circle(300 + i * 14.5, 300, 2, { fill: i < 6 ? PINK : '#FFD9DC', opacity: i < 6 ? 1 : 0.9 }));

  // ---- preset card
  p.push(panel(272, 326, 488, 220, { accent: ORANGE, glow: ORANGE }));
  p.push(label('// TURBO LOW-END PRESET', 296, 350, DEEP_ORANGE));
  p.push(button(596, 380, 132, 48, 'TOGGLE', 'violet', { rx: 13, glow: PINK }));
  const lines = [
    'G1GC LOW-PAUSE FLAGS TUNED FOR 2-4 THREAD CPUS',
    'AUTO TURBO PACK: SODIUM, LITHIUM, C2ME, SCALABLELUX + MORE',
    '720P WINDOW, RENDER 6, FAST GRAPHICS, PARTICLES MINIMAL',
    'LAUNCHER MINIMIZES IN-GAME. TURN OFF FOR PURE VANILLA.'
  ];
  lines.forEach((t, i) => {
    check('settings preset line ' + i, t, 12, 'regular', 0, 440);
    p.push(S.text(t, 296, 450 + i * 24, 12, { font: 'regular', fill: i === 3 ? MUTED : BODY }));
  });

  // ---- java card
  p.push(panel(784, 158, 464, 164, { accent: PINK, glow: ORANGE }));
  p.push(label('// JAVA RUNTIME', 808, 184, '#B3061F'));

  // ---- game folder card
  p.push(panel(784, 334, 464, 212, { accent: PINK, glow: PINK }));
  p.push(label('// GAME FOLDER', 808, 360, '#B3061F'));
  p.push(button(808, 376, 236, 44, 'OPEN GAME FOLDER', 'violet', { rx: 12, glow: PINK }));
  p.push(S.text('CONFIG, VERSIONS, MODS AND RUNTIMES LIVE HERE.', 808, 512, 10.5, { font: 'semibold', fill: MUTED, tracking: 0.5 }));

  // ---- honest fine print
  p.push(panel(272, 562, 976, 124, { fill: 'url(#infoGrad)', accent: PINK, stroke: '#FFC2C7', glow: PINK }));
  p.push(label('// THE HONEST FINE PRINT', 296, 586, DEEP_ORANGE));
  const notes = [
    'NO LAUNCHER CAN PROMISE 120 FPS ON EVERY PC. SODIUM + C2ME + SCALABLELUX + ENTITYCULLING + LITHIUM + FERRITECORE +',
    'IMMEDIATELYFAST + BADOPTIMIZATIONS + MODERNFIX + NOISIUM CUT CPU, RAM AND RENDER LOAD. IF FPS IS STILL LOW, DROP RENDER',
    'DISTANCE TO 4-6, USE THE 1280X720 WINDOW (F11 FULLSCREEN COSTS FPS ON WEAK GPUS) AND 1536-2048 MB RAM ON 8 GB SYSTEMS.',
    'OFFLINE ACCOUNTS PLAY WITHOUT OWNING THE GAME (SINGLEPLAYER / OFFLINE SERVERS). ONLINE SERVERS NEED A MICROSOFT ACCOUNT.'
  ];
  notes.forEach((n, i) => {
    check('fineprint ' + i, n, 11.6, 'regular', 0, 928);
    p.push(S.text(n, 296, 610 + i * 19.5, 11.6, { font: 'regular', fill: '#5A1A24' }));
  });
  return p.join('\n');
}

// 06 - Appearance. The real controls (theme swatches, background/icon pickers, strength
// slider) are a DOM panel rendered by the preload over the card area; this backdrop is
// the frame + card base behind it.
function appearance() {
  const p = frame('appearance', '// 06 - LOOK & FEEL', 'APPEARANCE', 'COLOR THEMES, CUSTOM BACKGROUND PHOTO AND CUSTOM LAUNCHER ICON');
  p.push(panel(272, 158, 976, 528, { accent: PINK, glow: PINK }));
  return p.join('\n');
}

module.exports = { home, versions, mods, packs, settings, appearance };
