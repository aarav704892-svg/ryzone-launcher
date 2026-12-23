'use strict';
// Generates the 8 static 1280x720 SVG screen backdrops (Red & White Edition) plus the soft
// glow / star costumes used by the animated Scratch FX sprite.

const fs = require('fs');
const path = require('path');
const K = require('./neon-kit.js');
const A = require('./neon-screens.js');
const B = require('./neon-screens2.js');

const W = K.W, H = K.H;

function buildAll() {
  const map = {
    home: A.home(),
    versions: A.versions(),
    mods: A.mods(),
    packs: A.packs(),
    settings: A.settings(),
    appearance: A.appearance(),
    accounts: B.accounts(),
    login: B.login(),
    console: B.consoleScreen()
  };
  const out = {};
  for (const k of Object.keys(map)) {
    out[k] = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n${K.DEFS}\n${map[k]}\n</svg>\n`;
  }
  return out;
}

// Costumes for the FX sprite (star particles + drifting glow orbs).
function buildFx() {
  const star = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><defs><radialGradient id="sg" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.95"/><stop offset="0.45" stop-color="#FF4D5E" stop-opacity="0.60"/><stop offset="1" stop-color="#FF4D5E" stop-opacity="0"/></radialGradient></defs><circle cx="8" cy="8" r="7.5" fill="url(#sg)"/><path d="M8 2.2 L8.9 7.1 L13.8 8 L8.9 8.9 L8 13.8 L7.1 8.9 L2.2 8 L7.1 7.1 Z" fill="#FFFFFF" opacity="0.95"/></svg>`;
  const orb = (color) => `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="560" viewBox="0 0 560 560"><defs><radialGradient id="og" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${color}" stop-opacity="0.34"/><stop offset="0.45" stop-color="${color}" stop-opacity="0.14"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><circle cx="280" cy="280" r="280" fill="url(#og)"/></svg>`;
  return {
    'fx-star.svg': star,
    'fx-orb-cyan.svg': orb('#E11D48'),
    'fx-orb-violet.svg': orb('#FF5A63'),
    'fx-orb-pink.svg': orb('#8F0B20')
  };
}

module.exports = { buildAll, buildFx };

if (require.main === module) {
  const dir = path.join(__dirname, 'assets');
  fs.mkdirSync(dir, { recursive: true });
  const all = buildAll();
  for (const k of Object.keys(all)) {
    fs.writeFileSync(path.join(dir, 'backdrop-' + k + '.svg'), all[k]);
    console.log('wrote backdrop-' + k + '.svg', all[k].length, 'bytes');
  }
  const fx = buildFx();
  for (const k of Object.keys(fx)) {
    fs.writeFileSync(path.join(dir, k), fx[k]);
    console.log('wrote ' + k, fx[k].length, 'bytes');
  }
}
