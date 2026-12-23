'use strict';
// Shared UI layout: used by the SVG backdrop generator AND the Scratch block builder
// so hitboxes and dynamic text always line up with the static artwork.

// Red & White Edition palette (glyph costumes, pen drawing and SVG backdrops all use it).
// Dynamic text sits on white glass cards, so all text colours are dark reds for contrast.
const COLORS = [
  '#2B0A10', // 0 deep maroon ink (primary text on white cards)
  '#D90429', // 1 strong red accent (selected / highlighted text)
  '#BE123C', // 2 rose red (warnings / busy)
  '#8C3B46', // 3 muted red-brown (secondary text)
  '#FFFFFF', // 4 pure white (PLAY label on the red gradient button)
  '#991B1B', // 5 dark red (errors)
  '#FFFFFF'  // 6 pure white (device code on the red gradient code box)
];

const FONT_PX = 64;            // glyph design: Consolas Bold 64px in a 64 x 80 cell
const CELL_W = 64;
const CELL_H = 80;
const ADV_PER_SIZE = 0.351875; // stage px advance per 1% of sprite size (35.1875 at 100%)
const ADV_AT_100 = 35.1875;

const SCREENS = ['home', 'versions', 'mods', 'packs', 'settings', 'appearance', 'accounts', 'login', 'console'];

const NAV = [
  { screen: 'home', label: 'HOME', icon: 'home', y: 88 },
  { screen: 'versions', label: 'VERSIONS', icon: 'versions', y: 152 },
  { screen: 'mods', label: 'MODS & FPS', icon: 'mods', y: 216 },
  { screen: 'packs', label: 'RESOURCE PACKS', icon: 'packs', y: 280 },
  { screen: 'settings', label: 'SETTINGS', icon: 'settings', y: 344 },
  { screen: 'appearance', label: 'APPEARANCE', icon: 'appearance', y: 408 },
  { screen: 'accounts', label: 'ACCOUNTS', icon: 'accounts', y: 472 },
  { screen: 'console', label: 'CONSOLE', icon: 'console', y: 536 }
];

const VER_ROW_Y = i => 248 + i * 54;
const VER_ROW_H = 50;
const VER_ROW_TEXT = { x: 290, size: 30, yOff: 13 };
// Mod and resource pack rows share the same geometry: a 52px thumbnail on the left,
// two lines of text, a small pill tag and the + ADD / REMOVE action button.
const MOD_ROW_Y = i => 284 + i * 66;
const MOD_ROW_H = 62;
const ROW_THUMB = { x: 290, yOff: 5, w: 52, h: 52 };
const MOD_NAME = { x: 354, size: 28, yOff: 8 };
const MOD_META = { x: 354, size: 20, yOff: 36 };
const MOD_ADD = { x: 1120, yOff: 13, w: 112, h: 36 };
// Top action buttons on the resource packs screen.
const PACK_BTNS = [
  { key: 'search', x: 272, w: 204, label: 'SEARCH PACKS' },
  { key: 'top', x: 486, w: 168, label: 'TOP PACKS' },
  { key: 'installed', x: 664, w: 180, label: 'INSTALLED' },
  { key: 'folder', x: 854, w: 182, label: 'OPEN FOLDER' }
];
const ACC_ROW_Y = i => 162 + i * 58;
const ACC_ROW_H = 52;
const ACC_ROW_TEXT = { x: 290, size: 28, yOff: 14 };
const ACC_SEL_TEXT = { x: 800, size: 22, yOff: 17 };
const LOG_LINE = { x: 292, y0: 196, step: 26, size: 27, count: 18 };

// Hitboxes in screen pixels [x1, y1, x2, y2] (1280 x 720, origin top-left).
const HIT = {
  chip: [1016, 10, 1264, 54],
  nav: NAV.map(n => [0, n.y - 2, 240, n.y + 58]),
  home: {
    play: [272, 504, 712, 608],
    verCard: [272, 380, 510, 484],
    accCard: [518, 380, 756, 484],
    setCard: [764, 380, 1002, 484],
    javaCard: [1010, 380, 1248, 484]
  },
  versions: {
    filters: {
      all: [272, 158, 362, 200],
      release: [372, 158, 496, 200],
      snapshot: [506, 158, 644, 200],
      old: [654, 158, 818, 200]
    },
    search: [1008, 158, 1248, 200],
    row: i => [272, VER_ROW_Y(i), 1248, VER_ROW_Y(i) + VER_ROW_H],
    prev: [272, 644, 392, 692],
    next: [404, 644, 524, 692]
  },
  mods: {
    search: [272, 188, 484, 232],
    fps: [496, 188, 760, 232],
    folder: [772, 188, 932, 232],
    clear: [944, 188, 1084, 232],
    add: i => [MOD_ADD.x, MOD_ROW_Y(i) + MOD_ADD.yOff, MOD_ADD.x + MOD_ADD.w, MOD_ROW_Y(i) + MOD_ADD.yOff + MOD_ADD.h]
  },
  packs: {
    search: [272, 188, 476, 232],
    top: [486, 188, 654, 232],
    installed: [664, 188, 844, 232],
    folder: [854, 188, 1036, 232],
    add: i => [MOD_ADD.x, MOD_ROW_Y(i) + MOD_ADD.yOff, MOD_ADD.x + MOD_ADD.w, MOD_ROW_Y(i) + MOD_ADD.yOff + MOD_ADD.h]
  },
  settings: {
    minus: [596, 200, 656, 258],
    plus: [668, 200, 728, 258],
    toggle: [596, 380, 728, 428],
    presetCard: [272, 326, 760, 546],
    openFolder: [808, 376, 1044, 420]
  },
  // Appearance controls are real DOM buttons rendered by the Electron preload over the
  // backdrop, so Scratch only needs the sidebar hitbox (added automatically from NAV).
  appearance: {},
  accounts: {
    row: i => [272, ACC_ROW_Y(i), 900, ACC_ROW_Y(i) + ACC_ROW_H],
    addOffline: [272, 470, 572, 524],
    ms: [584, 470, 900, 524]
  },
  login: {
    openBrowser: [1016, 184, 1224, 230],
    codeCard: [272, 268, 1248, 458],
    cancel: [272, 602, 492, 650],
    back: [504, 602, 744, 650]
  },
  console: {}
};

// Fixed dynamic text drawn from Scratch: [key, x, y, size, color]
// (x, y) = top-left of the first glyph cell (cell = 64x80 scaled by size/100).
const HOME_CARDS = [
  { x: 272, label: 'VERSION' },
  { x: 518, label: 'ACCOUNT' },
  { x: 764, label: 'PERFORMANCE' },
  { x: 1010, label: 'JAVA' }
];
const HOME_VALUES = [
  ['mcVersion', 288, 420, 36, 0],
  ['mcTypeText', 288, 452, 20, 3],
  ['accountName', 534, 420, 36, 0],
  ['accountType', 534, 452, 20, 3],
  ['modeInfo', 780, 420, 36, 0],
  ['perfSub', 780, 452, 20, 3],
  ['javaHomeVal', 1026, 420, 36, 0],
  ['javaHomeSub', 1026, 452, 20, 3],
  ['playHint', 272, 682, 20, 3]
];

const DRAW = {
  home: HOME_VALUES,
  versions: [
    ['verInfo', 272, 214, 26, 1],
    ['mcVersion', 930, 653, 30, 1]
  ],
  mods: [
    ['modsInfo', 272, 158, 24, 1],
    ['modsTitle', 272, 248, 28, 0],
    ['modMsg', 272, 630, 26, 2]
  ],
  packs: [
    ['packsInfo', 272, 158, 24, 1],
    ['packsTitle', 272, 248, 28, 0],
    ['packMsg', 272, 630, 26, 2]
  ],
  settings: [
    ['ramInfo', 296, 200, 72, 1],
    ['javaLine1', 808, 200, 26, 0],
    ['javaLine2', 808, 226, 26, 0],
    ['javaLine3', 808, 252, 26, 0],
    ['gameDirLine1', 808, 436, 22, 3],
    ['gameDirLine2', 808, 460, 22, 3]
  ],
  console: []
};

// Dynamic text drawn with custom logic (conditional colors / loops): documented here for reference.
const SPECIAL = {
  topbar: { accountName: { x: 1060, y: 15, size: 22, color: 0 }, accountType: { x: 1060, y: 35, size: 17, color: 3 } },
  homePlayLabel: { y: 513, size: 100, color: 4 },       // x computed from fixed 10-char width: 464
  homeStatus: { x: 272, y: 648, size: 26 },             // color = statusCol
  homeHint: { x: 272, y: 682, size: 20, color: 3 },
  home: { track: { x: 272, w: 440, y: 624, h: 10 } },
  versions: { selectedLabelX: 930, baseline: 674 },
  settings: { presetText: { x: 296, y: 372, size: 56 } },
  accounts: {
    msg: { x: 272, y: 544, size: 26, color: 0 },
    previewName: { cx: 1086, y: 262, size: 44, color: 0 },
    previewType: { cx: 1086, y: 300, size: 20, color: 3 },
    previewVersion: { cx: 1086, y: 328, size: 36, color: 1 },
    previewTypeText: { cx: 1086, y: 372, size: 20, color: 3 },
    previewMode: { cx: 1086, y: 398, size: 20, color: 2 }
  },
  login: {
    url: { x: 352, y: 200, size: 36, color: 1 },
    code: { cx: 760, y: 314, size: 78, color: 6 },
    state: { x: 352, y: 506, size: 34 },
    msg: { x: 352, y: 548, size: 24 }
  },
  // Row action button label ("+ ADD" in browse mode, "REMOVE" in installed mode),
  // drawn by Scratch over the static red button in the packs backdrop.
  packs: { btn: { cx: 1176, yOff: 22, size: 20, color: 4 } }
};

module.exports = {
  COLORS, FONT_PX, CELL_W, CELL_H, ADV_PER_SIZE, ADV_AT_100, SCREENS, NAV, HIT, DRAW,
  HOME_CARDS, HOME_VALUES, SPECIAL,
  VER_ROW_Y, VER_ROW_H, VER_ROW_TEXT, MOD_ROW_Y, MOD_ROW_H, ROW_THUMB, MOD_NAME, MOD_META, MOD_ADD, PACK_BTNS,
  ACC_ROW_Y, ACC_ROW_H, ACC_ROW_TEXT, ACC_SEL_TEXT, LOG_LINE
};
