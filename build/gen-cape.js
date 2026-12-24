'use strict';
// Generates the exclusive 64x32 RyZone VIP Cape PNG (Minecraft standard cape UV!)
// Front face: (1,1,10,16), Back face: (12,1,10,16), Edges: (0,1,1,16), (11,1,1,16), Top/Bottom: (1,0,10,1), (11,0,10,1)
const fs = require('fs');
const path = require('path');
const { createCanvas } = require('C:/Users/AY/Documents/Default Project/build/node_modules/@napi-rs/canvas');

const OUT_DIR = path.join(__dirname, '..', 'src', 'assets', 'capes');
fs.mkdirSync(OUT_DIR, { recursive: true });

function drawCape() {
  const cv = createCanvas(64, 32);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 64, 32);

  function fillFace(x, y, w, h, topCol, botCol) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, '#E11D48');
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  // Front & back main cloth (rich obsidian-to-crimson gradient)
  fillFace(1, 1, 10, 16, '#9F1239', '#4C0519');
  fillFace(12, 1, 10, 16, '#881337', '#3B0415');
  // Edges & top/bottom
  fillFace(0, 1, 1, 16, '#FACC15', '#B45309');
  fillFace(11, 1, 1, 16, '#FACC15', '#B45309');
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(1, 0, 10, 1);
  ctx.fillRect(11, 0, 10, 1);

  // Crisp golden VIP border trim around outer face (1,1,10,16)
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(1, 1, 10, 1);
  ctx.fillRect(1, 16, 10, 1);
  ctx.fillRect(1, 1, 1, 16);
  ctx.fillRect(10, 1, 1, 16);

  // Glowing white pixel crown at top center
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(3, 3, 1, 2); ctx.fillRect(5, 2, 2, 3); ctx.fillRect(8, 3, 1, 2);
  ctx.fillRect(3, 4, 6, 1);

  // Bold pixel "RZ" emblem in crisp white on center of cape
  ctx.fillStyle = '#FFFFFF';
  // R (x=3..5, y=7..11)
  ctx.fillRect(3, 7, 1, 5); ctx.fillRect(4, 7, 1, 1); ctx.fillRect(5, 8, 1, 1);
  ctx.fillRect(4, 9, 1, 1); ctx.fillRect(5, 10, 1, 2);
  // Z (x=6..8, y=7..11)
  ctx.fillRect(6, 7, 3, 1); ctx.fillRect(8, 8, 1, 1); ctx.fillRect(7, 9, 1, 1);
  ctx.fillRect(6, 10, 1, 1); ctx.fillRect(6, 11, 3, 1);

  // Subtle cyan diamond sparkle at bottom
  ctx.fillStyle = '#67E8F9';
  ctx.fillRect(5, 13, 2, 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(5, 13, 1, 1);

  // Back side subtle emblem
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(12, 1, 10, 1);
  ctx.fillRect(12, 16, 10, 1);

  const outPath = path.join(OUT_DIR, 'ryzone-vip-cape.png');
  fs.writeFileSync(outPath, cv.toBuffer('image/png'));
  console.log('VIP_CAPE_OK', outPath, fs.statSync(outPath).size + ' B');
}

drawCape();
