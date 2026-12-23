'use strict';
// Draws the RyZone Launcher app icon (vivid red tile with a white "RZ" and a white
// spark, red & white theme) with @napi-rs/canvas.
// Outputs a 256x256 PNG (window icon) and a multi-size ICO (Windows exe icon).
const fs = require('fs');
const path = require('path');
const { createCanvas } = require('@napi-rs/canvas');
const { THEMES } = require('../src/engine/themes.js');

function drawIcon(size, theme) {
  theme = theme || THEMES[0];
  const stops = theme.icon || ['#FF4D5E', '#E11D48', '#8F0B20'];
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const k = size / 256;
  ctx.save();
  ctx.scale(k, k);
  // rounded square tile
  const r = 56;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(256 - r, 0);
  ctx.quadraticCurveTo(256, 0, 256, r);
  ctx.lineTo(256, 256 - r);
  ctx.quadraticCurveTo(256, 256, 256 - r, 256);
  ctx.lineTo(r, 256);
  ctx.quadraticCurveTo(0, 256, 0, 256 - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, stops[0]);
  g.addColorStop(0.5, stops[1]);
  g.addColorStop(1, stops[2]);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // soft highlight + diagonal shine
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(128, 16, 170, 74, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath();
  ctx.moveTo(168, -10);
  ctx.lineTo(226, -10);
  ctx.lineTo(116, 266);
  ctx.lineTo(58, 266);
  ctx.closePath();
  ctx.fill();
  // soft white glow in the bottom corner
  const rg = ctx.createRadialGradient(226, 240, 0, 226, 240, 150);
  rg.addColorStop(0, 'rgba(255,255,255,0.36)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();
  // white spark (top-right)
  ctx.save();
  ctx.translate(196, 62);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? 25 : 8.5;
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // RZ wordmark
  ctx.save();
  ctx.shadowColor = 'rgba(60,8,18,0.42)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 120px Segoe UI, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RZ', 126, 140);
  ctx.restore();
  ctx.restore();
  return c.toBuffer('image/png');
}

// ICO container with PNG-compressed images (supported since Windows Vista).
function buildIco(pngs) {
  const count = pngs.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const entries = [];
  let offset = 6 + 16 * count;
  for (const { size, data } of pngs) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += data.length;
  }
  return Buffer.concat([header, ...entries, ...pngs.map(p => p.data)]);
}

function buildIcon(outFile, theme) {
  const big = drawIcon(256, theme);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, big);
  const sizes = [256, 64, 48, 32, 24, 16];
  const ico = buildIco(sizes.map(size => ({ size, data: size === 256 ? big : drawIcon(size, theme) })));
  fs.writeFileSync(outFile.replace(/\.png$/, '.ico'), ico);
  return { png: big, ico };
}

// One PNG + multi-size ICO per theme (the launcher swaps the desktop shortcut icon
// and window icon to the matching file whenever the user picks another theme).
function buildThemeIcons(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const out = {};
  for (const theme of THEMES) {
    out[theme.id] = buildIcon(path.join(outDir, theme.id + '.png'), theme);
  }
  return out;
}

module.exports = { buildIcon, buildThemeIcons, drawIcon, buildIco };

if (require.main === module) {
  const out = buildIcon(path.join(__dirname, 'assets', 'icon.png'));
  console.log('icon', out.png.length, 'bytes, ico', out.ico.length, 'bytes');
}
