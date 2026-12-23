'use strict';
// Red & White Edition backdrops, part 2: accounts, login, console.

const K = require('./neon-kit.js');
const { L, S, LIME, CYAN, VIOLET, PINK, MAGENTA, TEAL, DEEP_ORANGE, WHITE, MUTED, BODY, DIM, INK, ACCENTS, label, button, frame, panel, check } = K;
const ORANGE = K.AMBER;
const AMBER = K.AMBER;
const CARD_STROKE = '#FFD1D6';
const SHADOW = '#7F1024';

function accounts() {
  const p = frame('accounts', '// 07 - CREW', 'ACCOUNTS', 'OFFLINE ACCOUNTS NEED ONLY A USERNAME - MICROSOFT SIGN-IN IS OFFICIAL AND REQUIRED FOR ONLINE PLAY');

  // ---- account rows
  for (let i = 0; i < 5; i++) {
    const y = L.ACC_ROW_Y(i);
    p.push(S.rect(272, y + 3, 628, L.ACC_ROW_H, { rx: 12, fill: SHADOW, opacity: 0.10 }));
    p.push(S.rect(272, y, 628, L.ACC_ROW_H, { rx: 12, fill: 'url(#rowGrad)', stroke: CARD_STROKE, sw: 1.5 }));
    p.push(S.rect(280, y + 14, 4, 24, { rx: 2, fill: ACCENTS[i % 4] }));
    p.push('<path d="M878 ' + (y + 20) + ' L884 ' + (y + 26) + ' L878 ' + (y + 32) + '" fill="none" stroke="#E58A93" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>');
  }

  // ---- current player preview card
  p.push(panel(924, 164, 324, 284, { rx: 20, fill: 'url(#previewGrad)', stroke: '#FFB3BA', glow: PINK }));
  p.push(S.circle(1086, 232, 66, { fill: 'none', stroke: '#FFFFFF', sw: 1.4, opacity: 0.8 }));
  p.push(S.circle(1086, 232, 52, { fill: 'none', stroke: PINK, sw: 1.2, opacity: 0.35 }));
  p.push(S.text('CURRENT PLAYER', 1086, 188, 10.5, { font: 'bold', fill: '#B3061F', tracking: 1.8, anchor: 'middle' }));
  p.push(S.circle(1086, 236, 34, { fill: PINK, opacity: 0.18 }));
  p.push(S.circle(1086, 232, 31, { fill: '#FFFFFF', stroke: '#FFFFFF', sw: 2 }));
  p.push(S.circle(1086, 232, 24, { fill: 'url(#avatarGrad)', stroke: '#FFFFFF', sw: 1.6 }));
  p.push(S.circle(1086, 225.5, 6.6, { fill: '#FFFFFF' }));
  p.push('<path d="M1073 249 Q1086 235 1099 249 Z" fill="#FFFFFF"/>');
  p.push(S.rect(948, 326, 276, 1.5, { fill: '#FFC2C7' }));

  // ---- buttons
  p.push(button(272, 470, 300, 54, 'ADD OFFLINE ACCOUNT', 'lime', { rx: 15, size: 13.5, glow: ORANGE }));
  p.push(S.rect(581, 467, 322, 60, { rx: 18, fill: 'none', stroke: PINK, sw: 4, opacity: 0.25 }));
  p.push(S.rect(584, 472, 316, 54, { rx: 15, fill: SHADOW, opacity: 0.30 }));
  p.push(S.rect(584, 470, 316, 54, { rx: 15, fill: 'url(#msBtn)', stroke: '#FFFFFF', sw: 1.8 }));
  p.push(S.rect(587, 473, 310, 21, { rx: 10, fill: '#ffffff', opacity: 0.24 }));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    p.push(S.rect(604 + c * 10, 492 + r * 10, 8, 8, { fill: '#FFFFFF' }));
  }
  check('ms button label', 'SIGN IN WITH MICROSOFT', 13, 'bold', 1.0, 230);
  p.push(S.text('SIGN IN WITH MICROSOFT', 758, 501.6, 13, { font: 'bold', fill: '#FFFFFF', tracking: 1.0, anchor: 'middle' }));

  // ---- info panel
  p.push(panel(272, 574, 976, 112, { fill: '#FFF5F5', accent: PINK, stroke: '#FFD1D6' }));
  const notes = [
    'OFFLINE ACCOUNTS: JUST A USERNAME (3-16 LETTERS, NUMBERS OR _). NO PASSWORD, NO INTERNET AND NO GAME OWNERSHIP NEEDED.',
    'MICROSOFT ACCOUNTS: OFFICIAL DEVICE-CODE SIGN-IN AT MICROSOFT.COM/LINK. REQUIRED FOR ONLINE SERVERS; THE ACCOUNT MUST OWN THE GAME.',
    'UP TO 5 ACCOUNTS - CLICK A ROW TO SELECT IT. SESSIONS STAY ON THIS PC IN %APPDATA%/RYZONELAUNCHER/CONFIG.JSON.',
    'OFFLINE ACCOUNTS CANNOT JOIN ONLINE-MODE SERVERS - THAT IS A MINECRAFT RULE, NOT A LAUNCHER LIMIT.'
  ];
  notes.forEach((n, i) => {
    check('accounts note ' + i, n, 11.6, 'regular', 0, 928);
    p.push(S.text(n, 296, 601 + i * 22, 11.6, { font: 'regular', fill: '#5A1A24' }));
  });
  return p.join('\n');
}

function stepBadge(x, y, num, fill, stroke, textFill) {
  return S.rect(x, y + 2, 44, 44, { rx: 13, fill: SHADOW, opacity: 0.20 }) +
    S.rect(x, y, 44, 44, { rx: 13, fill: fill, stroke: stroke, sw: 1.6 }) +
    S.rect(x + 3, y + 3, 38, 16, { rx: 8, fill: '#ffffff', opacity: 0.30 }) +
    S.text(num, x + 22, y + 28.6, 15, { font: 'bold', fill: textFill || INK, tracking: 0.6, anchor: 'middle' });
}

function login() {
  const p = frame('login', '// 08 - OFFICIAL SIGN-IN', 'MICROSOFT SIGN-IN', 'OFFICIAL DEVICE CODE FLOW - NO PASSWORD EVER TOUCHES THIS LAUNCHER');

  // ---- step 1
  p.push(panel(272, 158, 976, 98, { accent: PINK }));
  p.push(stepBadge(292, 178, '01', 'url(#pinkBtn)', '#FFFFFF', '#FFFFFF'));
  p.push(label('STEP 1 - OPEN THIS PAGE IN YOUR BROWSER', 352, 185, MAGENTA));
  p.push(button(1016, 184, 208, 46, 'OPEN BROWSER', 'violet', { rx: 12, glow: PINK }));

  // ---- step 2
  p.push(panel(272, 268, 976, 190, { accent: AMBER }));
  p.push(stepBadge(292, 288, '02', 'url(#amberBtn)', '#FFFFFF', '#FFFFFF'));
  p.push(label('STEP 2 - ENTER THIS CODE AT MICROSOFT', 352, 296, DEEP_ORANGE));
  p.push(S.text('DEVICE CODE', 760, 305, 8.4, { font: 'mono', fill: DIM, tracking: 1.8, anchor: 'middle' }));
  p.push(S.rect(588, 308, 344, 102, { rx: 20, fill: PINK, opacity: 0.22 }));
  p.push(S.rect(596, 312, 328, 86, { rx: 14, fill: 'url(#heroGrad)', stroke: '#FFFFFF', sw: 2 }));
  p.push(S.rect(599, 315, 322, 34, { rx: 12, fill: '#FFFFFF', opacity: 0.16 }));
  // corner brackets on the code box
  const corners = [[606, 322, 1, 1], [914, 322, -1, 1], [606, 388, 1, -1], [914, 388, -1, -1]];
  for (const c of corners) {
    p.push('<path d="M' + (c[0] + 13 * c[2]) + ' ' + c[1] + ' H' + c[0] + ' V' + (c[1] + 13 * c[3]) + '" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>');
  }
  p.push(S.circle(628, 332, 2.4, { fill: '#FFFFFF' }));
  p.push(S.circle(892, 332, 2.4, { fill: '#FFD6DA' }));
  const hint = 'THE CODE IS CASE-SENSITIVE AND EXPIRES AFTER ABOUT 15 MINUTES. THE BROWSER OPENS AUTOMATICALLY - WAIT FOR SIGNED IN.';
  check('login hint', hint, 11.8, 'regular', 0, 930);
  p.push(S.text(hint, 296, 436, 11.8, { font: 'regular', fill: BODY }));

  // ---- step 3
  p.push(panel(272, 470, 976, 118, { accent: PINK }));
  p.push(stepBadge(292, 490, '03', 'url(#cyanBtn)', '#FFFFFF', '#8F0B20'));
  p.push(label('STATUS', 352, 496, '#B3061F'));
  for (let i = 0; i < 3; i++) p.push(S.circle(1186 + i * 20, 511, 4.6 - i * 0.6, { fill: i === 0 ? PINK : '#FFD1D6' }));

  // ---- actions
  p.push(button(272, 602, 220, 48, 'CANCEL SIGN-IN', 'danger', { rx: 12 }));
  p.push(button(504, 602, 240, 48, 'BACK TO ACCOUNTS', 'violet', { rx: 12, glow: PINK }));
  const note = 'NEVER SHARE YOUR CODE. MICROSOFT IS THE ONLY PLACE YOU TYPE IT. RYZONE LAUNCHER ONLY RECEIVES A SESSION TOKEN FOR THIS PC.';
  check('login note', note, 11.4, 'regular', 0, 980);
  p.push(S.text(note, 272, 680, 11.4, { font: 'regular', fill: MUTED }));
  return p.join('\n');
}

function consoleScreen() {
  const p = frame('console', '// 09 - LIVE FEED', 'CONSOLE', 'LIVE LAUNCHER AND MINECRAFT LOG - LAST 18 LINES, NEWEST AT THE BOTTOM');
  p.push(S.rect(269, 159, 982, 518, { rx: 22, fill: 'none', stroke: PINK, sw: 5, opacity: 0.20 }));
  p.push(S.rect(272, 162, 976, 512, { rx: 16, fill: SHADOW, opacity: 0.12 }));
  p.push(S.rect(272, 158, 976, 512, { rx: 16, fill: 'url(#consoleGrad)', stroke: '#FFB3BA', sw: 2 }));
  // terminal title strip (vivid red gradient)
  p.push(S.rect(273, 159, 974, 29, { rx: 15, fill: 'url(#searchGrad)' }));
  p.push(S.rect(273, 174, 974, 14, { fill: 'url(#searchGrad)' }));
  p.push(S.rect(273, 188, 974, 2, { fill: '#FFFFFF', opacity: 0.5 }));
  p.push(S.circle(292, 174, 4.6, { fill: '#FFFFFF' }));
  p.push(S.circle(309, 174, 4.6, { fill: '#FFD6DA' }));
  p.push(S.circle(326, 174, 4.6, { fill: '#FFB3BA' }));
  p.push(S.text('RYZONE://LIVE-CONSOLE  -  ENGINE + MINECRAFT OUTPUT', 346, 177.6, 9.2, { font: 'mono', fill: '#FFFFFF', tracking: 1.2 }));
  p.push(S.circle(1170, 174, 3.6, { fill: '#FFFFFF' }));
  p.push(S.text('STREAMING', 1232, 177.6, 8.8, { font: 'mono', fill: '#FFFFFF', tracking: 1.5, anchor: 'end' }));
  // log rows (dynamic text is drawn by Scratch at L.LOG_LINE)
  for (let i = 0; i < L.LOG_LINE.count; i++) {
    const y = L.LOG_LINE.y0 + i * L.LOG_LINE.step;
    if (i % 2 === 1) p.push(S.rect(284, y - 3, 952, 23, { rx: 5, fill: '#FFF1F1', opacity: 0.85 }));
    p.push(S.circle(281, y + 10.5, 1.7, { fill: '#FFB3BA' }));
  }
  p.push(S.rect(286, 190, 1.5, 470, { fill: '#FFD6DA' }));
  // right scroll rail
  p.push(S.rect(1236, 198, 4, 120, { rx: 2, fill: '#FFD6DA' }));
  p.push(S.rect(1236, 198, 4, 46, { rx: 2, fill: 'url(#pinkBtn)' }));
  const tip = 'TIP: THE CONSOLE SHOWS DOWNLOAD PROGRESS, JAVA ERRORS AND GAME CRASH OUTPUT. LAUNCHER LINES START WITH [HH:MM:SS], GAME LINES WITH GAME:.';
  check('console tip', tip, 11.2, 'regular', 0, 976);
  p.push(S.text(tip, 272, 692, 11.2, { font: 'regular', fill: MUTED }));
  return p.join('\n');
}

module.exports = { accounts, login, consoleScreen };
