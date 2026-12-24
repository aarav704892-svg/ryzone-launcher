'use strict';
// "Red & White Edition" visual kit for RyZone Launcher: vivid red palette on white
// glass cards, SVG <defs> and shared drawing helpers. Geometry (nav, cards, rows,
// buttons) matches layout.js so hitboxes and Scratch-drawn dynamic text line up with
// the static artwork.

const S = require('./svgkit.js');
const L = require('./layout.js');

const W = 1280, H = 720;
const INK = '#2B0A10';
const WHITE = '#FFFFFF';
const PINK = '#E11D48';
const VIOLET = '#A30D2A';
const MAGENTA = '#D90429';
const ORANGE = '#FF5A63';
const DEEP_ORANGE = '#B3061F';
const CYAN = '#FF8A8A';
const TEAL = '#B91C1C';
const LIME = '#FF3B4E';
const YELLOW = '#FFD6DA';
const ROSE = '#C81E1E';
const MUTED = '#8C3B46';
const BODY = '#5A1A24';
const DIM = '#B0767E';
const ACCENTS = [PINK, ORANGE, DEEP_ORANGE, '#FF7B7B'];
const NAV_COLORS = [PINK, MAGENTA, DEEP_ORANGE, ORANGE, PINK, MAGENTA, TEAL];

const DEFS = `<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFDDE0"/><stop offset="0.32" stop-color="#FFFFFF"/><stop offset="0.64" stop-color="#FFF0F0"/><stop offset="1" stop-color="#FFC9CF"/></linearGradient>
<radialGradient id="nebulaPink" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FF3B4E" stop-opacity="0.52"/><stop offset="0.55" stop-color="#FF3B4E" stop-opacity="0.18"/><stop offset="1" stop-color="#FF3B4E" stop-opacity="0"/></radialGradient>
<radialGradient id="nebulaOrange" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FF7B7B" stop-opacity="0.52"/><stop offset="0.55" stop-color="#FF7B7B" stop-opacity="0.18"/><stop offset="1" stop-color="#FF7B7B" stop-opacity="0"/></radialGradient>
<radialGradient id="nebulaCyan" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FF9AA2" stop-opacity="0.48"/><stop offset="0.55" stop-color="#FF9AA2" stop-opacity="0.16"/><stop offset="1" stop-color="#FF9AA2" stop-opacity="0"/></radialGradient>
<radialGradient id="nebulaViolet" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#C81E3A" stop-opacity="0.40"/><stop offset="0.55" stop-color="#C81E3A" stop-opacity="0.14"/><stop offset="1" stop-color="#C81E3A" stop-opacity="0"/></radialGradient>
<radialGradient id="nebulaLime" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFB3BA" stop-opacity="0.46"/><stop offset="0.55" stop-color="#FFB3BA" stop-opacity="0.16"/><stop offset="1" stop-color="#FFB3BA" stop-opacity="0"/></radialGradient>
<linearGradient id="heroGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A30D2A"/><stop offset="0.5" stop-color="#E11D48"/><stop offset="1" stop-color="#FF4D5E"/></linearGradient>
<linearGradient id="heroStroke" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.5" stop-color="#FFD6DA"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>
<linearGradient id="cardGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF7F7"/></linearGradient>
<linearGradient id="rowGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF5F5"/></linearGradient>
<linearGradient id="thumbGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE4E6"/><stop offset="1" stop-color="#FF9AA2"/></linearGradient>
<linearGradient id="panelGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF8F8"/></linearGradient>
<linearGradient id="previewGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.5" stop-color="#FFE9EA"/><stop offset="1" stop-color="#FFD1D6"/></linearGradient>
<linearGradient id="chipGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF1F1"/></linearGradient>
<linearGradient id="navyGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFE9EA"/></linearGradient>
<linearGradient id="limeBtn" x1="0" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="#FF5A63"/><stop offset="0.5" stop-color="#E11D48"/><stop offset="1" stop-color="#A30D2A"/></linearGradient>
<linearGradient id="limeGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1F1"/><stop offset="1" stop-color="#FFB3BA"/></linearGradient>
<linearGradient id="pinkBtn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF4D5E"/><stop offset="1" stop-color="#B3061F"/></linearGradient>
<linearGradient id="violetBtn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B3061F"/><stop offset="1" stop-color="#E11D48"/></linearGradient>
<linearGradient id="cyanBtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFB3BA"/></linearGradient>
<linearGradient id="amberBtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8A8A"/><stop offset="1" stop-color="#D90429"/></linearGradient>
<linearGradient id="msBtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C81E1E"/><stop offset="1" stop-color="#7F1024"/></linearGradient>
<linearGradient id="dangerGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1F1"/><stop offset="1" stop-color="#FFD6DA"/></linearGradient>
<linearGradient id="navActive" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A30D2A"/><stop offset="0.55" stop-color="#D90429"/><stop offset="1" stop-color="#FF4D5E"/></linearGradient>
<linearGradient id="avatarGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF7B7B"/><stop offset="1" stop-color="#B3061F"/></linearGradient>
<linearGradient id="titleGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8F0B20"/><stop offset="0.55" stop-color="#D90429"/><stop offset="1" stop-color="#FF4D5E"/></linearGradient>
<linearGradient id="hrGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8F0B20"/><stop offset="0.33" stop-color="#E11D48"/><stop offset="0.66" stop-color="#FFB3BA"/><stop offset="1" stop-color="#E11D48"/></linearGradient>
<linearGradient id="shineTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.30"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
<linearGradient id="cellOn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FF8A8A"/></linearGradient>
<linearGradient id="cellOn2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE4E6"/><stop offset="1" stop-color="#FF4D5E"/></linearGradient>
<linearGradient id="codeStroke" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFD6DA"/></linearGradient>
<linearGradient id="sideGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF5F5"/></linearGradient>
<linearGradient id="accentV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8F0B20"/><stop offset="0.4" stop-color="#E11D48"/><stop offset="0.72" stop-color="#FF7B7B"/><stop offset="1" stop-color="#FFC2C7"/></linearGradient>
<linearGradient id="searchGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#A30D2A"/><stop offset="1" stop-color="#E11D48"/></linearGradient>
<linearGradient id="infoGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF4F4"/></linearGradient>
<linearGradient id="consoleGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF9F9"/></linearGradient>
<radialGradient id="glowPink" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FF3B4E" stop-opacity="0.42"/><stop offset="1" stop-color="#FF3B4E" stop-opacity="0"/></radialGradient>
<radialGradient id="glowGreen" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FF7B7B" stop-opacity="0.45"/><stop offset="1" stop-color="#FF7B7B" stop-opacity="0"/></radialGradient>
<radialGradient id="glowCyan" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FF8A8A" stop-opacity="0.38"/><stop offset="1" stop-color="#FF8A8A" stop-opacity="0"/></radialGradient>
<radialGradient id="glowViolet" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#C81E3A" stop-opacity="0.38"/><stop offset="1" stop-color="#C81E3A" stop-opacity="0"/></radialGradient>
<pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.2" fill="#D90429" fill-opacity="0.13"/></pattern>
<pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M44 0 H0 V44" fill="none" stroke="#B91C3C" stroke-opacity="0.06" stroke-width="1"/></pattern>
</defs>`;

function check(label, str, size, font, tracking, maxW) {
  const w = S.measure(str, size, font, tracking || 0);
  if (w > maxW) console.warn('WARN ' + label + ' too wide: ' + Math.round(w) + ' > ' + maxW + ' | ' + str);
  return w;
}

function label(str, x, baseline, fill) {
  return S.text(str, x, baseline, 9.6, { font: 'mono', fill: fill || MAGENTA, tracking: 1.5 });
}

function mono(str, x, y, size, fill, opts) {
  opts = opts || {};
  return S.text(str, x, y, size, { font: 'mono', fill: fill || INK, tracking: opts.tracking == null ? 1.0 : opts.tracking, anchor: opts.anchor });
}

function bold(str, x, y, size, fill, opts) {
  opts = opts || {};
  return S.text(str, x, y, size, { font: 'bold', fill: fill || INK, tracking: opts.tracking == null ? 1.0 : opts.tracking, anchor: opts.anchor });
}

const BTN = {
  lime: { fill: 'url(#limeBtn)', stroke: '#FFFFFF', text: '#FFFFFF' },
  pink: { fill: 'url(#pinkBtn)', stroke: '#FFD6DA', text: '#FFFFFF' },
  violet: { fill: 'url(#violetBtn)', stroke: '#FFD6DA', text: '#FFFFFF' },
  cyan: { fill: 'url(#cyanBtn)', stroke: '#FFFFFF', text: '#8F0B20' },
  amber: { fill: 'url(#amberBtn)', stroke: '#FFFFFF', text: '#FFFFFF' },
  navy: { fill: 'url(#navyGrad)', stroke: '#FFB3BA', text: '#B3061F' },
  danger: { fill: 'url(#dangerGrad)', stroke: '#FFB3BA', text: '#991B1B' },
  ms: { fill: 'url(#msBtn)', stroke: '#FFB3BA', text: '#FFFFFF' }
};

function button(x, y, w, h, textStr, style, opts) {
  opts = opts || {};
  const st = BTN[style || 'navy'];
  const size = opts.size || 12.5;
  const tracking = opts.tracking == null ? 1.2 : opts.tracking;
  const cy = y + h / 2 + size * 0.35;
  const rx = opts.rx == null ? 12 : opts.rx;
  let out = '';
  if (opts.glow) out += S.rect(x - 3, y - 2, w + 6, h + 7, { rx: rx + 3, fill: opts.glow, opacity: 0.30 });
  out += S.rect(x, y + 2, w, h, { rx: rx, fill: '#7F1024', opacity: 0.14 });
  out += S.rect(x, y, w, h, { rx: rx, fill: st.fill, stroke: st.stroke, sw: 1.4 });
  if (style !== 'navy' && style !== 'danger' && style !== 'cyan') {
    out += S.rect(x + 3, y + 3, w - 6, Math.round(h * 0.4), { rx: Math.min(14, Math.round(h * 0.4 / 2)), fill: '#ffffff', opacity: 0.24 });
  }
  out += S.text(textStr, x + w / 2 + (opts.shiftX || 0), Math.round(cy * 10) / 10, size, {
    font: 'bold', fill: st.text, tracking, anchor: 'middle'
  });
  return out;
}

function pill(x, y, textStr, fill, stroke, color) {
  const w = Math.ceil(S.measure(textStr, 10, 'bold', 1.2)) + 38;
  return {
    w,
    svg: S.rect(x, y, w, 30, { rx: 15, fill: fill, stroke: stroke, sw: 1.4 }) +
      S.rect(x + 4, y + 3, w - 8, 11, { rx: 5.5, fill: '#ffffff', opacity: 0.28 }) +
      S.circle(x + 14, y + 15, 2.8, { fill: color || INK }) +
      S.text(textStr, x + w / 2 + 5, y + 19.4, 10, { font: 'bold', fill: color || INK, tracking: 1.2, anchor: 'middle' })
  };
}

// Small rounded "mod chip" used by the home screen turbo-stack panel.
function modChip(x, y, textStr, color, w) {
  const tw = S.measure(textStr, 9.4, 'bold', 0.4);
  const cw = w || Math.ceil(tw) + 24;
  return {
    w: cw,
    svg: S.rect(x, y, cw, 22, { rx: 8, fill: '#FFFFFF', stroke: '#FFD1D6', sw: 1 }) +
      S.circle(x + 10, y + 11, 2.8, { fill: color }) +
      S.text(textStr, x + 16, y + 14.8, 9.4, { font: 'bold', fill: BODY, tracking: 0.4 })
  };
}

function frame(screen, eyebrow, title, subtitle) {
  const p = [];
  p.push(S.rect(0, 0, W, H, { fill: 'url(#bg)' }));
  // big red aura blobs on white
  p.push(S.circle(1200, 0, 540, { fill: 'url(#nebulaPink)' }));
  p.push(S.circle(20, 720, 560, { fill: 'url(#nebulaOrange)' }));
  p.push(S.circle(820, 800, 520, { fill: 'url(#nebulaCyan)' }));
  p.push(S.circle(620, 40, 480, { fill: 'url(#nebulaViolet)' }));
  p.push(S.circle(170, 300, 420, { fill: 'url(#nebulaLime)' }));
  p.push(S.rect(0, 0, W, H, { fill: 'url(#grid)' }));
  p.push(S.rect(0, 0, W, H, { fill: 'url(#dots)', opacity: 0.55 }));

  // ---- top bar (white glass)
  p.push(S.rect(0, 0, W, 62, { fill: '#FFFFFF', opacity: 0.93 }));
  p.push(S.rect(0, 62, W, 3, { fill: 'url(#hrGrad)' }));
  p.push(S.circle(34, 32, 38, { fill: 'url(#glowPink)' }));
  p.push(S.rect(18, 18, 36, 34, { rx: 11, fill: '#B3061F', opacity: 0.20 }));
  p.push(S.rect(16, 14, 36, 36, { rx: 11, fill: 'url(#pinkBtn)', stroke: '#FFFFFF', sw: 1.4 }));
  p.push(S.rect(18.5, 16.5, 31, 14, { rx: 7, fill: '#ffffff', opacity: 0.30 }));
  p.push(S.text('RZ', 34, 38.4, 16, { font: 'bold', fill: '#FFFFFF', anchor: 'middle' }));
  check('top title', 'RyZone Launcher', 19, 'bold', 0.6, 180);
  p.push(S.text('RyZone Launcher', 62, 31, 19, { font: 'bold', fill: INK, tracking: 0.6 }));
  check('top sub', 'RED & WHITE // TURBO 2.4', 8.2, 'mono', 1.3, 190);
  p.push(S.text('RED & WHITE // TURBO 2.4', 63, 46, 8.2, { font: 'mono', fill: '#D90429', tracking: 1.3 }));
  p.push(S.rect(258, 17, 64, 20, { rx: 10, fill: 'url(#limeBtn)', stroke: '#FFFFFF', sw: 1.2 }));
  p.push(S.text('TURBO', 290, 31.4, 8.4, { font: 'bold', fill: '#FFFFFF', tracking: 1.2, anchor: 'middle' }));
  p.push(S.rect(330, 17, 50, 20, { rx: 10, fill: 'url(#amberBtn)', stroke: '#FFFFFF', sw: 1.2 }));
  p.push(S.text('v2.4', 355, 31.4, 8.4, { font: 'bold', fill: '#FFFFFF', tracking: 1.0, anchor: 'middle' }));

  // account chip (text is drawn dynamically by the Scratch host sprite)
  p.push(S.rect(1013, 7, 254, 50, { rx: 25, fill: 'none', stroke: PINK, sw: 4, opacity: 0.20 }));
  p.push(S.rect(1016, 10, 248, 44, { rx: 22, fill: 'url(#previewGrad)', stroke: '#FF8A8A', sw: 1.6 }));
  p.push(S.circle(1040, 32, 14.5, { fill: 'url(#avatarGrad)', stroke: '#FFFFFF', sw: 1.6 }));
  p.push(S.circle(1040, 28.6, 4.2, { fill: '#FFFFFF' }));
  p.push('<path d="M1032.6 41.2 Q1040 33.6 1047.4 41.2 Z" fill="#FFFFFF"/>');

  // ---- sidebar (white glass)
  p.push(S.rect(0, 64, 240, 656, { fill: 'url(#sideGrad)', opacity: 0.92 }));
  p.push(S.rect(0, 64, 240, 656, { fill: 'url(#dots)', opacity: 0.45 }));
  p.push(S.rect(239, 64, 2, 656, { fill: 'url(#accentV)' }));
  p.push(S.text('WORKSPACE', 22, 80, 8.4, { font: 'mono', fill: MAGENTA, tracking: 2.0 }));
  L.NAV.forEach((n, i) => {
    const active = n.screen === screen;
    const y = n.y;
    const nc = NAV_COLORS[i % NAV_COLORS.length];
    if (active) {
      p.push(S.rect(9, y - 2, 222, 60, { rx: 16, fill: 'none', stroke: PINK, sw: 4, opacity: 0.22 }));
      p.push(S.rect(12, y + 2, 216, 56, { rx: 13, fill: '#7F1024', opacity: 0.18 }));
      p.push(S.rect(12, y, 216, 56, { rx: 13, fill: 'url(#navActive)', stroke: '#FFFFFF', sw: 1.4 }));
      p.push(S.rect(14, y + 11, 3.5, 34, { rx: 1.75, fill: '#FFFFFF' }));
      p.push(S.rect(22, y + 11, 34, 34, { rx: 10, fill: '#FFFFFF', opacity: 0.24 }));
      p.push(S.icon(n.icon, 27, y + 16, '#FFFFFF', 2.0));
      check('nav ' + n.label, n.label, 13, 'bold', 1.3, 134);
      p.push(S.text(n.label, 70, y + 34, 13, { font: 'bold', fill: '#FFFFFF', tracking: 1.3 }));
      p.push('<path d="M205 ' + (y + 21) + ' L212 ' + (y + 28) + ' L205 ' + (y + 35) + '" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
    } else {
      p.push(S.rect(22, y + 11, 34, 34, { rx: 10, fill: '#FFF1F1', stroke: '#FFD1D6', sw: 1 }));
      p.push(S.icon(n.icon, 27, y + 16, nc, 1.9));
      check('nav ' + n.label, n.label, 13, 'bold', 1.3, 134);
      p.push(S.text(n.label, 70, y + 34, 13, { font: 'bold', fill: '#5A1620', tracking: 1.3 }));
    }
  });
  // sidebar footer card (vivid red gradient)
  p.push(S.rect(13, 626, 208, 80, { rx: 14, fill: '#7F1024', opacity: 0.16 }));
  p.push(S.rect(16, 622, 208, 80, { rx: 14, fill: 'url(#heroGrad)', stroke: '#FFFFFF', sw: 1.4 }));
  p.push(S.rect(19, 625, 202, 28, { rx: 12, fill: '#FFFFFF', opacity: 0.16 }));
  p.push(S.circle(33, 641, 7, { fill: 'url(#glowGreen)' }));
  p.push(S.circle(33, 641, 3.2, { fill: '#FFFFFF' }));
  p.push(S.text('RYZONE CORE 2.4', 44, 644.6, 10.2, { font: 'bold', fill: '#FFFFFF', tracking: 1.0 }));
  p.push(S.text('UI: 673 GLYPHS / 9 BACKDROPS', 30, 663, 8.0, { font: 'semibold', fill: '#FFE4E6', tracking: 0.3 }));
  p.push(S.text('TURBOWARP / ELECTRON / NODE', 30, 678, 8.0, { font: 'semibold', fill: '#FFE4E6', tracking: 0.3 }));
  p.push(S.text('ENGINE: JAVASCRIPT', 30, 692, 8.0, { font: 'semibold', fill: '#FFE4E6', tracking: 0.3 }));

  // ---- content heading
  p.push(S.rect(246, 82, 12, 51, { rx: 6, fill: PINK, opacity: 0.16 }));
  p.push(S.rect(250, 86, 4, 43, { rx: 2, fill: 'url(#accentV)' }));
  p.push(S.text(eyebrow, 272, 86, 9.0, { font: 'mono', fill: MAGENTA, tracking: 1.5 }));
  p.push(S.text(title, 272, 117, 35, { font: 'bold', fill: 'url(#titleGrad)', tracking: 0.2 }));
  check('subtitle ' + screen, subtitle, 10.4, 'semibold', 0.9, 960);
  p.push(S.text(subtitle, 272, 140, 10.4, { font: 'semibold', fill: MUTED, tracking: 0.9 }));
  return p;
}

function panel(x, y, w, h, opts) {
  opts = opts || {};
  const rx = opts.rx == null ? 18 : opts.rx;
  const accent = opts.accent;
  let out = '';
  if (opts.glow) out += S.rect(x - 2, y - 2, w + 4, h + 4, { rx: rx + 2, fill: 'none', stroke: opts.glow, sw: 4, opacity: 0.20 });
  out += S.rect(x, y + 3, w, h, { rx: rx, fill: '#7F1024', opacity: 0.10 });
  out += S.rect(x, y, w, h, { rx: rx, fill: opts.fill || 'url(#cardGrad)', stroke: opts.stroke || '#FFD1D6', sw: opts.sw == null ? 1.6 : opts.sw });
  if (accent) out += S.rect(x + 24, y, 46, 3, { rx: 1.5, fill: accent });
  return out;
}

module.exports = {
  W, H, LIME, CYAN, VIOLET, AMBER: ORANGE, YELLOW, ROSE, PINK, MAGENTA, TEAL, DEEP_ORANGE,
  WHITE, MUTED, BODY, DIM, INK, ACCENTS, NAV_COLORS,
  DEFS, L, S, check, label, mono, bold, BTN, button, pill, modChip, frame, panel
};
