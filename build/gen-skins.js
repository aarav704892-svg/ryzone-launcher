'use strict';
// Generates 30 original, shaded 64x64 Minecraft Java Edition skins (RGBA PNG)
// plus catalog.json in src/assets/skins/. Run directly or from build/package-app.js.

const fs = require('fs');
const path = require('path');
const { createCanvas } = require(path.join(__dirname, 'node_modules', '@napi-rs', 'canvas'));

const OUT_DIR = path.join(__dirname, '..', 'src', 'assets', 'skins');

// Deterministic tiny hash for crisp pixel-art shading/noise
function hash(x, y, s) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  n = n ^ (n >> 16);
  return ((n >>> 0) % 1000) / 1000;
}

function hexToRgb(h) {
  const s = h.replace('#', '');
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }

function shade(hex, delta) {
  const [r, g, b] = hexToRgb(hex);
  return [clamp(r + delta), clamp(g + delta), clamp(b + delta)];
}

// 30 distinct, awesome original skin definitions
const SKINS = [
  { id: 'ryzone-pro', name: 'RyZone Pro', cat: 'PRO', variant: 'classic', seed: 101,
    skin: '#F3C9A8', hair: '#1A1118', eye: '#E11D48', top: '#E11D48', top2: '#FFFFFF',
    pants: '#1E1B24', shoe: '#D90429', accent: '#FF6B7A', style: 'hoodie', headAcc: 'headset', chest: 'rz', glow: false },
  { id: 'crimson-ninja', name: 'Crimson Ninja', cat: 'HERO', variant: 'classic', seed: 102,
    skin: '#E6BC9A', hair: '#121015', eye: '#FF3B4D', top: '#1A141A', top2: '#B91C1C',
    pants: '#141016', shoe: '#7F1D1D', accent: '#EF4444', style: 'ninja', headAcc: 'mask', chest: 'strap', glow: true },
  { id: 'neon-cyber', name: 'Neon Cyber', cat: 'CYBER', variant: 'classic', seed: 103,
    skin: '#E9C3A5', hair: '#0F172A', eye: '#22D3EE', top: '#111827', top2: '#06B6D4',
    pants: '#0B1220', shoe: '#22D3EE', accent: '#22D3EE', style: 'tech', headAcc: 'visor', chest: 'core', glow: true },
  { id: 'ender-knight', name: 'Ender Knight', cat: 'MAGIC', variant: 'classic', seed: 104,
    skin: '#181322', hair: '#0B0910', eye: '#E879F9', top: '#241836', top2: '#4C1D95',
    pants: '#181124', shoe: '#A855F7', accent: '#D946EF', style: 'armor', headAcc: 'helmet', chest: 'core', glow: true },
  { id: 'frost-mage', name: 'Frost Mage', cat: 'MAGIC', variant: 'slim', seed: 105,
    skin: '#F1D4C2', hair: '#E0F2FE', eye: '#38BDF8', top: '#0284C7', top2: '#BAE6FD',
    pants: '#0C4A6E', shoe: '#E0F2FE', accent: '#38BDF8', style: 'robe', headAcc: 'crown', chest: 'gem', glow: true },
  { id: 'gold-samurai', name: 'Gold Samurai', cat: 'HERO', variant: 'classic', seed: 106,
    skin: '#E6B898', hair: '#1C1917', eye: '#FACC15', top: '#991B1B', top2: '#F59E0B',
    pants: '#292524', shoe: '#D97706', accent: '#FBBF24', style: 'armor', headAcc: 'horns', chest: 'belt', glow: false },
  { id: 'creeper-hoodie', name: 'Creeper Hoodie', cat: 'PRO', variant: 'classic', seed: 107,
    skin: '#F0C4A0', hair: '#3B281E', eye: '#10B981', top: '#16A34A', top2: '#4ADE80',
    pants: '#1F2937', shoe: '#15803D', accent: '#22C55E', style: 'hoodie', headAcc: 'hood', chest: 'creeper', glow: false },
  { id: 'lava-demon', name: 'Lava Demon', cat: 'WILD', variant: 'classic', seed: 108,
    skin: '#2B1816', hair: '#1A0B0A', eye: '#FF8A00', top: '#1F1110', top2: '#EA580C',
    pants: '#180E0E', shoe: '#F97316', accent: '#FF6B00', style: 'demon', headAcc: 'horns', chest: 'cracks', glow: true },
  { id: 'shadow-assassin', name: 'Shadow Blade', cat: 'HERO', variant: 'classic', seed: 109,
    skin: '#D6B094', hair: '#0F172A', eye: '#34D399', top: '#18181B', top2: '#3F3F46',
    pants: '#09090B', shoe: '#059669', accent: '#10B981', style: 'ninja', headAcc: 'hood', chest: 'strap', glow: true },
  { id: 'ocean-diver', name: 'Ocean Diver', cat: 'WILD', variant: 'classic', seed: 110,
    skin: '#DFB293', hair: '#27272A', eye: '#7DD3FC', top: '#1D4ED8', top2: '#F59E0B',
    pants: '#1E3A8A', shoe: '#334155', accent: '#3B82F6', style: 'armor', headAcc: 'visor', chest: 'core', glow: false },
  { id: 'solar-paladin', name: 'Solar Paladin', cat: 'HERO', variant: 'classic', seed: 111,
    skin: '#F3CBA8', hair: '#D97706', eye: '#2563EB', top: '#F8FAFC', top2: '#F59E0B',
    pants: '#CBD5E1', shoe: '#B45309', accent: '#FBBF24', style: 'armor', headAcc: 'crown', chest: 'cross', glow: false },
  { id: 'sakura-ronin', name: 'Sakura Ronin', cat: 'PRO', variant: 'slim', seed: 112,
    skin: '#F7D7C4', hair: '#231924', eye: '#EC4899', top: '#F472B6', top2: '#FCE7F3',
    pants: '#312E81', shoe: '#BE185D', accent: '#F472B6', style: 'robe', headAcc: 'bandana', chest: 'belt', glow: false },
  { id: 'glitch-hacker', name: 'Glitch Hacker', cat: 'CYBER', variant: 'classic', seed: 113,
    skin: '#121814', hair: '#090D0A', eye: '#4ADE80', top: '#111827', top2: '#22C55E',
    pants: '#0A0F14', shoe: '#16A34A', accent: '#4ADE80', style: 'tech', headAcc: 'shades', chest: 'glitch', glow: true },
  { id: 'arctic-wolf', name: 'Arctic Wolf', cat: 'WILD', variant: 'classic', seed: 114,
    skin: '#E5E7EB', hair: '#F8FAFC', eye: '#06B6D4', top: '#475569', top2: '#F8FAFC',
    pants: '#334155', shoe: '#0F172A', accent: '#67E8F9', style: 'hoodie', headAcc: 'ears', chest: 'scarf', glow: false },
  { id: 'obsidian-golem', name: 'Obsidian Golem', cat: 'WILD', variant: 'classic', seed: 115,
    skin: '#2E2340', hair: '#1A1326', eye: '#C084FC', top: '#241B35', top2: '#6D28D9',
    pants: '#1C142B', shoe: '#4C1D95', accent: '#A78BFA', style: 'armor', headAcc: 'helmet', chest: 'cracks', glow: true },
  { id: 'sky-pilot', name: 'Sky Pilot', cat: 'HERO', variant: 'classic', seed: 116,
    skin: '#ECC19E', hair: '#5C3A21', eye: '#0284C7', top: '#78350F', top2: '#FDE68A',
    pants: '#1E293B', shoe: '#451A03', accent: '#F59E0B', style: 'tech', headAcc: 'goggles', chest: 'strap', glow: false },
  { id: 'void-astronaut', name: 'Void Astro', cat: 'CYBER', variant: 'classic', seed: 117,
    skin: '#111827', hair: '#0F172A', eye: '#60A5FA', top: '#F1F5F9', top2: '#3B82F6',
    pants: '#CBD5E1', shoe: '#1E293B', accent: '#60A5FA', style: 'armor', headAcc: 'visor', chest: 'core', glow: true },
  { id: 'royal-king', name: 'Royal King', cat: 'MAGIC', variant: 'classic', seed: 118,
    skin: '#F1C5A0', hair: '#451A03', eye: '#1D4ED8', top: '#991B1B', top2: '#F8FAFC',
    pants: '#1E1B4B', shoe: '#78350F', accent: '#FACC15', style: 'robe', headAcc: 'crown', chest: 'belt', glow: false },
  { id: 'pixel-pirate', name: 'Pixel Pirate', cat: 'WILD', variant: 'classic', seed: 119,
    skin: '#DEAC86', hair: '#2A1B12', eye: '#111827', top: '#F8FAFC', top2: '#DC2626',
    pants: '#1E293B', shoe: '#451A03', accent: '#EF4444', style: 'ninja', headAcc: 'bandana', chest: 'strap', glow: false },
  { id: 'emerald-ranger', name: 'Emerald Ranger', cat: 'HERO', variant: 'classic', seed: 120,
    skin: '#EBC09D', hair: '#4A2E19', eye: '#059669', top: '#047857', top2: '#78350F',
    pants: '#292524', shoe: '#451A03', accent: '#34D399', style: 'hoodie', headAcc: 'hood', chest: 'strap', glow: false },
  { id: 'redstone-eng', name: 'Redstone Pro', cat: 'PRO', variant: 'classic', seed: 121,
    skin: '#E8BD98', hair: '#291D16', eye: '#EF4444', top: '#374151', top2: '#EF4444',
    pants: '#1F2937', shoe: '#7F1D1D', accent: '#F87171', style: 'tech', headAcc: 'goggles', chest: 'core', glow: true },
  { id: 'nether-wraith', name: 'Nether Wraith', cat: 'MAGIC', variant: 'classic', seed: 122,
    skin: '#1A0B0E', hair: '#100406', eye: '#FBBF24', top: '#450A0A', top2: '#F59E0B',
    pants: '#2A0707', shoe: '#92400E', accent: '#F59E0B', style: 'robe', headAcc: 'hood', chest: 'cracks', glow: true },
  { id: 'midnight-vamp', name: 'Midnight Vamp', cat: 'MAGIC', variant: 'classic', seed: 123,
    skin: '#E5E1E6', hair: '#0F0A14', eye: '#E11D48', top: '#181020', top2: '#BE123C',
    pants: '#0E0914', shoe: '#1F2937', accent: '#F43F5E', style: 'robe', headAcc: 'shades', chest: 'gem', glow: false },
  { id: 'thunder-hero', name: 'Thunder Hero', cat: 'CYBER', variant: 'classic', seed: 124,
    skin: '#EFC4A2', hair: '#1E293B', eye: '#FACC15', top: '#1E3A8A', top2: '#FACC15',
    pants: '#172554', shoe: '#EAB308', accent: '#FDE047', style: 'tech', headAcc: 'visor', chest: 'bolt', glow: true },
  { id: 'desert-nomad', name: 'Desert Nomad', cat: 'WILD', variant: 'classic', seed: 125,
    skin: '#CFA079', hair: '#271A10', eye: '#F59E0B', top: '#D97706', top2: '#0F766E',
    pants: '#92400E', shoe: '#451A03', accent: '#14B8A6', style: 'robe', headAcc: 'bandana', chest: 'scarf', glow: false },
  { id: 'bamboo-monk', name: 'Bamboo Monk', cat: 'WILD', variant: 'classic', seed: 126,
    skin: '#E8BC97', hair: '#2C221A', eye: '#1F2937', top: '#84CC16', top2: '#D6D3D1',
    pants: '#4D7C0F', shoe: '#78350F', accent: '#A3E635', style: 'robe', headAcc: 'bandana', chest: 'belt', glow: false },
  { id: 'galaxy-mage', name: 'Galaxy Mage', cat: 'MAGIC', variant: 'slim', seed: 127,
    skin: '#EED0BE', hair: '#312E81', eye: '#C084FC', top: '#1E1B4B', top2: '#A855F7',
    pants: '#0F0D2B', shoe: '#6D28D9', accent: '#C084FC', style: 'robe', headAcc: 'crown', chest: 'glitch', glow: true },
  { id: 'toxic-sci', name: 'Toxic Lab', cat: 'CYBER', variant: 'classic', seed: 128,
    skin: '#E7BE9B', hair: '#1E293B', eye: '#84CC16', top: '#F8FAFC', top2: '#65A30D',
    pants: '#1E293B', shoe: '#3F6212', accent: '#A3E635', style: 'tech', headAcc: 'goggles', chest: 'core', glow: true },
  { id: 'cherry-gamer', name: 'Cherry Gamer', cat: 'PRO', variant: 'slim', seed: 129,
    skin: '#F6D5C3', hair: '#3F1D2E', eye: '#F43F5E', top: '#EC4899', top2: '#FFFFFF',
    pants: '#1F2937', shoe: '#DB2777', accent: '#F472B6', style: 'hoodie', headAcc: 'ears', chest: 'heart', glow: false },
  { id: 'diamond-guard', name: 'Diamond Guard', cat: 'PRO', variant: 'classic', seed: 130,
    skin: '#ECC2A0', hair: '#1E293B', eye: '#22D3EE', top: '#06B6D4', top2: '#E0F2FE',
    pants: '#0891B2', shoe: '#0E7490', accent: '#67E8F9', style: 'armor', headAcc: 'helmet', chest: 'gem', glow: true }
];

function drawSkin(def) {
  const cv = createCanvas(64, 64);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(64, 64);
  const d = img.data;

  function px(x, y, rgb, a = 255) {
    if (x < 0 || y < 0 || x >= 64 || y >= 64) return;
    const i = (y * 64 + x) * 4;
    d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = a;
  }

  function fillBox(x, y, w, h, hex, noise = 10, edgeShade = -14) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        let delta = (hash(dx + x, dy + y, def.seed) - 0.5) * noise * 2;
        if (dx === 0 || dx === w - 1) delta += edgeShade * 0.45;
        if (dy === 0) delta += 6;
        if (dy === h - 1) delta += edgeShade * 0.55;
        px(x + dx, y + dy, shade(hex, delta));
      }
    }
  }

  function fillRectFlat(x, y, w, h, hex, delta = 0) {
    const rgb = shade(hex, delta);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) px(x + dx, y + dy, rgb);
    }
  }

  // ---- HEAD BASE (front, right, left, back, top, bottom) ----
  fillBox(8, 8, 8, 8, def.skin, 6, -8);    // front
  fillBox(0, 8, 8, 8, def.skin, 6, -12);   // right
  fillBox(16, 8, 8, 8, def.skin, 6, -12);  // left
  fillBox(24, 8, 8, 8, def.hair, 9, -16);  // back hair
  fillBox(8, 0, 8, 8, def.hair, 9, -10);   // top hair
  fillBox(16, 0, 8, 8, def.skin, 5, -18);  // bottom

  // Side hair wraps
  fillBox(0, 8, 8, 3, def.hair, 8, -10);
  fillBox(0, 8, 3, 6, def.hair, 8, -10);
  fillBox(16, 8, 8, 3, def.hair, 8, -10);
  fillBox(21, 8, 3, 6, def.hair, 8, -10);
  // Front fringe
  fillBox(8, 8, 8, 2, def.hair, 8, -8);
  px(8, 10, shade(def.hair, -4));
  px(15, 10, shade(def.hair, -4));
  if (hash(2, 3, def.seed) > 0.45) { px(9, 10, shade(def.hair, 6)); px(10, 10, shade(def.hair, -6)); }

  // Eyes (row 12-13)
  const white = [248, 250, 252];
  const eyeRgb = hexToRgb(def.eye);
  const darkEye = shade(def.eye, -45);
  px(9, 12, white); px(10, 12, eyeRgb);
  px(9, 13, white); px(10, 13, darkEye);
  px(13, 12, eyeRgb); px(14, 12, white);
  px(13, 13, darkEye); px(14, 13, white);
  if (def.glow) {
    px(10, 12, shade(def.eye, 35));
    px(13, 12, shade(def.eye, 35));
  }
  // Subtle mouth / shadow
  fillRectFlat(11, 14, 2, 1, def.skin, -24);

  // ---- HEAD OVERLAY (hat / accessories) ----
  const acc = def.headAcc;
  if (acc === 'headset') {
    // Band on top & sides + glowing ear cups
    fillRectFlat(40, 0, 8, 2, '#1F2937', 8);
    fillRectFlat(35, 8, 2, 6, '#1F2937', 0);
    fillRectFlat(34, 11, 3, 4, def.top, 0);
    px(35, 12, hexToRgb(def.accent));
    fillRectFlat(51, 8, 2, 6, '#1F2937', 0);
    fillRectFlat(51, 11, 3, 4, def.top, 0);
    px(52, 12, hexToRgb(def.accent));
    // Mic arm
    px(40, 14, [31, 41, 55]); px(41, 14, [31, 41, 55]); px(42, 14, hexToRgb(def.accent));
  } else if (acc === 'mask') {
    fillBox(40, 12, 8, 4, def.top2, 7, -14);
    fillBox(32, 12, 8, 4, def.top2, 7, -14);
    fillBox(48, 12, 8, 4, def.top2, 7, -14);
    fillBox(56, 12, 8, 4, def.top2, 7, -14);
    fillRectFlat(40, 9, 8, 1, def.accent, 0);
  } else if (acc === 'visor' || acc === 'shades' || acc === 'goggles') {
    const vCol = acc === 'shades' ? '#0F172A' : def.accent;
    fillRectFlat(40, 11, 8, 3, '#1E293B', -8);
    fillRectFlat(41, 12, 2, 1, vCol, 28);
    fillRectFlat(45, 12, 2, 1, vCol, 28);
    if (acc === 'visor') {
      fillRectFlat(40, 12, 8, 2, vCol, 0);
      px(41, 12, [255, 255, 255]); px(42, 12, shade(vCol, 55));
    }
    fillRectFlat(32, 12, 8, 1, '#1E293B', 0);
    fillRectFlat(48, 12, 8, 1, '#1E293B', 0);
    fillRectFlat(56, 12, 8, 1, '#1E293B', 0);
  } else if (acc === 'helmet') {
    fillBox(40, 8, 8, 3, def.top2, 8, -12);
    fillRectFlat(40, 10, 1, 5, def.top2, -10);
    fillRectFlat(47, 10, 1, 5, def.top2, -10);
    fillRectFlat(43, 8, 2, 4, def.accent, 15);
    fillBox(32, 8, 8, 7, def.top2, 8, -12);
    fillBox(48, 8, 8, 7, def.top2, 8, -12);
    fillBox(56, 8, 8, 7, def.top2, 8, -12);
    fillBox(40, 0, 8, 8, def.top2, 8, -6);
  } else if (acc === 'crown') {
    fillRectFlat(40, 9, 8, 2, '#F59E0B', 10);
    px(40, 8, hexToRgb('#FACC15')); px(43, 8, hexToRgb('#FACC15')); px(44, 8, hexToRgb('#FACC15')); px(47, 8, hexToRgb('#FACC15'));
    px(43, 9, hexToRgb(def.accent)); px(44, 9, hexToRgb(def.accent));
    fillRectFlat(32, 9, 8, 2, '#D97706', 0);
    fillRectFlat(48, 9, 8, 2, '#D97706', 0);
    fillRectFlat(56, 9, 8, 2, '#D97706', 0);
  } else if (acc === 'horns') {
    fillRectFlat(40, 8, 2, 3, def.accent, 18); px(40, 7, hexToRgb(def.accent));
    fillRectFlat(46, 8, 2, 3, def.accent, 18);
    fillRectFlat(38, 8, 2, 2, def.accent, 0);
    fillRectFlat(48, 8, 2, 2, def.accent, 0);
    fillRectFlat(40, 9, 8, 1, def.top2, -5);
  } else if (acc === 'hood') {
    fillBox(40, 8, 8, 2, def.top, 8, -10);
    fillRectFlat(40, 10, 1, 6, def.top, -10);
    fillRectFlat(47, 10, 1, 6, def.top, -10);
    fillBox(32, 8, 8, 8, def.top, 8, -14);
    fillBox(48, 8, 8, 8, def.top, 8, -14);
    fillBox(56, 8, 8, 8, def.top, 8, -14);
    fillBox(40, 0, 8, 8, def.top, 8, -6);
  } else if (acc === 'ears') {
    fillRectFlat(40, 8, 2, 2, def.top2, 8); px(41, 8, hexToRgb(def.accent));
    fillRectFlat(46, 8, 2, 2, def.top2, 8); px(46, 8, hexToRgb(def.accent));
    fillRectFlat(40, 0, 8, 2, def.top, 0);
    fillRectFlat(35, 11, 2, 3, def.accent, 0);
    fillRectFlat(51, 11, 2, 3, def.accent, 0);
  } else if (acc === 'bandana') {
    fillBox(40, 9, 8, 2, def.top2, 6, -10);
    fillBox(32, 9, 8, 2, def.top2, 6, -10);
    fillBox(48, 9, 8, 2, def.top2, 6, -10);
    fillBox(56, 9, 8, 2, def.top2, 6, -10);
    fillRectFlat(59, 11, 2, 3, def.accent, 0);
  }

  // ---- TORSO BASE ----
  fillBox(20, 20, 8, 12, def.top, 9, -16);   // front
  fillBox(32, 20, 8, 12, def.top, 9, -18);   // back
  fillBox(16, 20, 4, 12, def.top, 8, -18);   // right side
  fillBox(28, 20, 4, 12, def.top, 8, -18);   // left side
  fillBox(20, 16, 8, 4, def.top, 7, -6);     // top
  fillBox(28, 16, 8, 4, def.pants, 6, -18);  // bottom

  // Chest emblems & patterns
  const c = def.chest;
  if (c === 'rz') {
    // Crisp white/red Turbo chevron + zip
    fillRectFlat(23, 20, 2, 12, def.top2, -4);
    fillRectFlat(20, 22, 8, 2, def.top2, 0);
    fillRectFlat(20, 29, 8, 2, '#1E1B24', 0);
    fillRectFlat(34, 22, 4, 6, def.top2, 0);
    fillRectFlat(35, 24, 2, 2, def.top, 0);
  } else if (c === 'core') {
    fillRectFlat(22, 23, 4, 4, '#0F172A', 0);
    fillRectFlat(23, 24, 2, 2, def.accent, 35);
    fillRectFlat(20, 29, 8, 1, def.top2, 0);
    fillRectFlat(34, 23, 4, 4, def.top2, -10);
  } else if (c === 'creeper') {
    fillRectFlat(22, 23, 1, 2, '#052E16', 0);
    fillRectFlat(25, 23, 1, 2, '#052E16', 0);
    fillRectFlat(23, 25, 2, 2, '#052E16', 0);
    fillRectFlat(22, 26, 1, 3, '#052E16', 0);
    fillRectFlat(25, 26, 1, 3, '#052E16', 0);
  } else if (c === 'strap') {
    for (let i = 0; i < 8; i++) {
      px(20 + i, 20 + i, hexToRgb(def.top2));
      if (21 + i < 32) px(20 + i, 21 + i, shade(def.top2, -18));
    }
    fillRectFlat(20, 29, 8, 2, def.top2, -20);
    px(23, 29, hexToRgb(def.accent)); px(24, 29, hexToRgb(def.accent));
  } else if (c === 'belt') {
    fillRectFlat(20, 27, 8, 2, '#1C1917', 0);
    fillRectFlat(23, 27, 2, 2, def.accent, 10);
    fillRectFlat(32, 27, 8, 2, '#1C1917', 0);
  } else if (c === 'cracks') {
    const g = shade(def.accent, 25);
    px(22, 22, g); px(23, 23, g); px(24, 23, g); px(25, 24, g);
    px(24, 25, g); px(23, 26, g); px(22, 27, g); px(25, 27, g);
    px(35, 23, g); px(36, 24, g); px(35, 25, g); px(34, 26, g);
  } else if (c === 'gem' || c === 'heart') {
    fillRectFlat(23, 23, 2, 3, def.accent, 22);
    px(22, 24, hexToRgb(def.accent)); px(25, 24, hexToRgb(def.accent));
  } else if (c === 'cross') {
    fillRectFlat(23, 21, 2, 8, def.top2, 10);
    fillRectFlat(21, 23, 6, 2, def.top2, 10);
  } else if (c === 'bolt') {
    px(24, 21, hexToRgb(def.accent)); px(23, 22, hexToRgb(def.accent)); px(24, 23, hexToRgb(def.accent));
    px(25, 23, hexToRgb(def.accent)); px(24, 24, hexToRgb(def.accent)); px(23, 25, hexToRgb(def.accent));
  } else if (c === 'glitch') {
    for (let i = 0; i < 14; i++) {
      const gx = 20 + Math.floor(hash(i, 7, def.seed) * 8);
      const gy = 20 + Math.floor(hash(7, i, def.seed) * 11);
      px(gx, gy, hexToRgb(i % 2 ? def.accent : def.top2));
    }
  } else if (c === 'scarf') {
    fillRectFlat(20, 20, 8, 2, def.accent, 0);
    fillRectFlat(25, 22, 2, 5, def.accent, -10);
    fillRectFlat(32, 20, 8, 2, def.accent, -10);
  }

  // Collar / scarf jacket overlay on torso
  fillRectFlat(20, 36, 8, 2, def.top2, 0);
  fillRectFlat(20, 46, 8, 2, def.top2, -12);
  fillRectFlat(32, 36, 8, 2, def.top2, -8);

  // ---- ARMS (Classic 4px wide) ----
  function drawArm(fx, fy, ox, oy) {
    // base front/back/outer/inner/top/bottom
    fillBox(fx, fy, 4, 12, def.top, 8, -14);       // front
    fillBox(fx + 8, fy, 4, 12, def.top, 8, -18);   // back
    fillBox(fx - 4, fy, 4, 12, def.top, 8, -16);   // side A
    fillBox(fx + 4, fy, 4, 12, def.top, 8, -16);   // side B
    fillBox(fx, fy - 4, 4, 4, def.top, 7, -6);     // top
    fillBox(fx + 4, fy - 4, 4, 4, def.skin, 5, -12); // bottom hand
    // Accent cuff + exposed hands
    for (const sx of [fx - 4, fx, fx + 4, fx + 8]) {
      fillRectFlat(sx, fy + 7, 4, 2, def.top2, 0);
      fillBox(sx, fy + 9, 4, 3, def.skin, 5, -10);
      // Sleeve rim overlay
      fillRectFlat(sx, fy + 6 + (oy - fy), 4, 2, def.top2, -8);
    }
    void ox;
  }
  drawArm(44, 20, 44, 36); // Right arm
  // Left arm (note overlay is at +16 X: 52, 52)
  fillBox(36, 52, 4, 12, def.top, 8, -14);
  fillBox(44, 52, 4, 12, def.top, 8, -18);
  fillBox(32, 52, 4, 12, def.top, 8, -16);
  fillBox(40, 52, 4, 12, def.top, 8, -16);
  fillBox(36, 48, 4, 4, def.top, 7, -6);
  fillBox(40, 48, 4, 4, def.skin, 5, -12);
  for (const sx of [32, 36, 40, 44]) {
    fillRectFlat(sx, 59, 4, 2, def.top2, 0);
    fillBox(sx, 61, 4, 3, def.skin, 5, -10);
  }
  fillRectFlat(52, 58, 4, 2, def.top2, -8);
  fillRectFlat(56, 58, 4, 2, def.top2, -8);

  // ---- LEGS ----
  function drawLeg(fx, fy) {
    fillBox(fx, fy, 4, 12, def.pants, 8, -16);
    fillBox(fx + 8, fy, 4, 12, def.pants, 8, -18);
    fillBox(fx - 4, fy, 4, 12, def.pants, 8, -16);
    fillBox(fx + 4, fy, 4, 12, def.pants, 8, -16);
    fillBox(fx, fy - 4, 4, 4, def.pants, 7, -10);
    fillBox(fx + 4, fy - 4, 4, 4, def.shoe, 6, -22);
    for (const sx of [fx - 4, fx, fx + 4, fx + 8]) {
      fillBox(sx, fy + 9, 4, 3, def.shoe, 6, -12);
      px(sx + 1, fy + 9, hexToRgb(def.accent));
    }
  }
  drawLeg(4, 20);  // Right leg
  drawLeg(20, 52); // Left leg

  ctx.putImageData(img, 0, 0);
  return cv.toBuffer('image/png');
}

function buildAllSkins() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const catalog = [];
  for (const def of SKINS) {
    const file = def.id + '.png';
    const buf = drawSkin(def);
    fs.writeFileSync(path.join(OUT_DIR, file), buf);
    catalog.push({
      id: def.id,
      name: def.name,
      category: def.cat,
      variant: def.variant,
      file: file,
      accent: def.accent
    });
  }
  fs.writeFileSync(path.join(OUT_DIR, 'catalog.json'), JSON.stringify(catalog, null, 2));
  return catalog;
}

if (require.main === module) {
  const cat = buildAllSkins();
  console.log('Generated', cat.length, 'skins in', OUT_DIR);
}

module.exports = { buildAllSkins, SKINS, OUT_DIR };
