'use strict';
// Assembles the RyZone Launcher Scratch 3 project (.sb3): static SVG backdrops,
// 577 vector glyph costumes, pen-stamp text renderer and the click/ask/navigation logic.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');
const L = require('./layout.js');
const G = require('./gen-glyphs.js');
const B = require('./gen-backdrops.js');
const { Kit, V, ARG, callSpec, S, X } = require('./scratch-kit.js');

const CHAN = 96; // costumes reserved per colour: 94 glyphs + 2 reserved slots

const md5 = buf => crypto.createHash('md5').update(buf).digest('hex');
const ASSET_DIR = path.join(__dirname, 'assets');

function buildProject(opts) {
  opts = opts || {};
  const assets = new Map(); // "md5.ext" -> Buffer

  // ---------------------------------------------------------------- targets
  const stage = {
    isStage: true, name: 'Stage', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes: [], sounds: [], volume: 100, layerOrder: 0, tempo: 60,
    videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null
  };
  const host = {
    isStage: false, name: 'Host', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes: [], sounds: [], volume: 100, layerOrder: 1, visible: true,
    x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'
  };
  // Animated ambience layer: drifting star particles and slow-orbiting glow blobs.
  // It sits above the pen layer (Scratch always paints pen below sprites), so every FX
  // costume is a soft gradient drawn with a high ghost effect to keep text fully readable.
  const fx = {
    isStage: false, name: 'FX', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes: [], sounds: [], volume: 100, layerOrder: 2, visible: true,
    x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'
  };

  // ---------------------------------------------------------------- assets
  function registerAsset(file, dataFormat) {
    const buf = fs.readFileSync(path.join(ASSET_DIR, file));
    const id = md5(buf);
    assets.set(id + '.' + dataFormat, buf);
    return id;
  }

  const backdropNames = ['home', 'versions', 'mods', 'packs', 'settings', 'appearance', 'accounts', 'login', 'console'];
  const backdrops = backdropNames.map((name, i) => {
    const file = 'backdrop-' + name + '.svg';
    const id = registerAsset(file, 'svg');
    return {
      name: name, bitmapResolution: 1, dataFormat: 'svg', assetId: id, md5ext: id + '.svg',
      rotationCenterX: 640, rotationCenterY: 360
    };
  });
  stage.costumes = backdrops;
  // put "home" first so the editor / initial frame opens on the home screen
  {
    const hi = backdrops.findIndex(b => b.name === 'home');
    if (hi > 0) { const [b] = backdrops.splice(hi, 1); backdrops.unshift(b); }
    stage.currentCostume = 0;
  }

  const glyphMeta = opts.glyphMeta || JSON.parse(fs.readFileSync(path.join(ASSET_DIR, 'glyphs.json'), 'utf8'));
  host.costumes = glyphMeta.costumes.map(c => {
    const id = registerAsset(c.file, 'svg');
    return {
      name: c.name, bitmapResolution: 1, dataFormat: 'svg', assetId: id, md5ext: id + '.svg',
      rotationCenterX: L.CELL_W / 2, rotationCenterY: L.CELL_H / 2
    };
  });

  // FX costumes: 1 star, 2 cyan orb, 3 violet orb, 4 pink orb (1-based Scratch costume numbers)
  const fxMeta = [
    ['fx-star.svg', 8, 8, 'star'],
    ['fx-orb-cyan.svg', 280, 280, 'orbCyan'],
    ['fx-orb-violet.svg', 280, 280, 'orbViolet'],
    ['fx-orb-pink.svg', 280, 280, 'orbPink']
  ];
  fx.costumes = fxMeta.map(m => {
    const id = registerAsset(m[0], 'svg');
    return {
      name: m[3], bitmapResolution: 1, dataFormat: 'svg', assetId: id, md5ext: id + '.svg',
      rotationCenterX: m[1], rotationCenterY: m[2]
    };
  });

  // ---------------------------------------------------------------- variables / lists / broadcasts
  const kit = new Kit(stage, host);
  ['screen|home', 'rev|-1', 'lastClick|0', 'asking|0', 'sx|0', 'sy|0', 'hit|0',
    'ti|0', 'tchr|', 'tIdx|0', 'drawStr|', 'drawX|0', 'drawY|0', 'drawSz|0', 'drawColr|0', 'tmpCol|0'
  ].forEach(spec => {
    const k = spec.indexOf('|');
    kit.defVar(spec.slice(0, k), spec.slice(k + 1));
  });
  kit.defList('CHARS', glyphMeta.chars);
  kit.defBroadcast('click');

  // ---------------------------------------------------------------- procedures
  const hitProc = kit.proc('hit', ['hx', 'hy', 'x1', 'y1', 'x2', 'y2'], true);
  const drawTextProc = kit.proc('draw text', ['text', 'x', 'y', 'size', 'color'], true);
  const drawCenterProc = kit.proc('draw center', ['text', 'cx', 'y', 'size', 'color'], true);
  const redrawProc = kit.proc('redraw', [], true);
  const drawTopbarProc = kit.proc('drawTopbar', [], true);
  const drawHomeProc = kit.proc('drawHome', [], true);
  const drawVersionsProc = kit.proc('drawVersions', [], true);
  const drawModsProc = kit.proc('drawMods', [], true);
  const drawPacksProc = kit.proc('drawPacks', [], true);
  const drawSettingsProc = kit.proc('drawSettings', [], true);
  const drawAccountsProc = kit.proc('drawAccounts', [], true);
  const drawLoginProc = kit.proc('drawLogin', [], true);
  const drawConsoleProc = kit.proc('drawConsole', [], true);

  // draw text: stamps one glyph costume per visible character.
  const adv = X.mul(V('drawSz'), L.ADV_PER_SIZE);
  kit.define(drawTextProc, [
    S.set('drawStr', ARG('text')),
    S.set('drawSz', ARG('size')),
    S.set('drawColr', ARG('color')),
    S.set('drawX', ARG('x')),
    S.set('drawY', ARG('y')),
    S.set('ti', 1),
    S.repeat(X.len(V('drawStr')), [
      S.set('tchr', X.letter(V('ti'), V('drawStr'))),
      S.ifThen(X.not(X.eq(V('tchr'), ' ')), [
        S.set('tIdx', X.itemNum(V('tchr'), 'CHARS')),
        S.ifThen(X.not(X.eq(V('tIdx'), 0)), [
          // costume index = colour * 96 + glyph index + 1  (1-based Scratch costume numbering)
          S.setCostume(X.add(X.add(X.mul(V('drawColr'), CHAN), V('tIdx')), 1)),
          S.setSize(V('drawSz')),
          S.goto(
            X.add(X.add(X.sub(V('drawX'), 640), X.mul(X.sub(V('ti'), 1), adv)), X.mul(V('drawSz'), 0.32)),
            X.sub(X.sub(360, V('drawY')), X.mul(V('drawSz'), 0.4))
          ),
          S.stamp()
        ])
      ]),
      S.change('ti', 1)
    ])
  ], 700, 40);

  // draw center: horizontally centres the string around stage pixel cx.
  kit.define(drawCenterProc, [
    callSpec(drawTextProc, [
      ARG('text'),
      X.sub(ARG('cx'), X.mul(X.mul(X.len(ARG('text')), ARG('size')), L.ADV_PER_SIZE / 2)),
      ARG('y'), ARG('size'), ARG('color')
    ])
  ], 700, 520);

  // hit: rectangle hit test in screenshot pixels (x right, y down)
  kit.define(hitProc, [
    S.ifElse(
      X.or(
        X.or(X.lt(ARG('hx'), ARG('x1')), X.gt(ARG('hx'), ARG('x2'))),
        X.or(X.lt(ARG('hy'), ARG('y1')), X.gt(ARG('hy'), ARG('y2')))
      ),
      [S.set('hit', 0)],
      [S.set('hit', 1)]
    )
  ], 700, 720);

  const dt = (text, x, y, size, color) => callSpec(drawTextProc, [text, x, y, size, color]);
  const dc = (text, cx, y, size, color) => callSpec(drawCenterProc, [text, cx, y, size, color]);
  const gv = key => X.get(key);

  // ---------------------------------------------------------------- drawTopbar
  kit.define(drawTopbarProc, [
    dt(gv('accountName'), 1060, 15, 22, 0),
    dt(gv('accountType'), 1060, 35, 17, 3)
  ], 700, 900);

  // ---------------------------------------------------------------- drawHome
  {
    const body = [];
    for (const [key, x, y, size, color] of L.HOME_VALUES) body.push(dt(gv(key), x, y, size, color));
    body.push(dc(gv('playLabel'), 492, L.SPECIAL.homePlayLabel.y, 100, 4));
    body.push(dt(gv('status'), 272, 648, 26, gv('statusCol')));
    body.push(S.ifThen(X.eq(gv('progressShow'), '1'), [
      S.penUp(),
      S.penColor('#E11D48'),
      S.penSize(10),
      S.goto(L.SPECIAL.home.track.x - 640, 360 - (L.SPECIAL.home.track.y + L.SPECIAL.home.track.h / 2)),
      S.penDown(),
      S.goto(
        X.add(L.SPECIAL.home.track.x - 640, X.mul(X.mul(gv('progress'), L.SPECIAL.home.track.w), 0.01)),
        360 - (L.SPECIAL.home.track.y + L.SPECIAL.home.track.h / 2)
      ),
      S.penUp()
    ]));
    kit.define(drawHomeProc, body, 700, 1050);
  }

  // ---------------------------------------------------------------- drawVersions
  {
    const body = [
      dt(gv('verInfo'), L.DRAW.versions[0][1], L.DRAW.versions[0][2], L.DRAW.versions[0][3], L.DRAW.versions[0][4]),
      dt(gv('mcVersion'), L.DRAW.versions[1][1], L.DRAW.versions[1][2], L.DRAW.versions[1][3], L.DRAW.versions[1][4])
    ];
    for (let i = 0; i < 7; i++) {
      const n = i + 1;
      const y = L.VER_ROW_Y(i) + L.VER_ROW_TEXT.yOff;
      body.push(S.ifThen(X.not(X.eq(gv('verRow' + n), '')), [
        S.ifElse(X.eq(gv('verId' + n), gv('selVersion')),
          [dt(X.join('> ', gv('verRow' + n)), L.VER_ROW_TEXT.x, y, L.VER_ROW_TEXT.size, 1)],
          [dt(X.join('  ', gv('verRow' + n)), L.VER_ROW_TEXT.x, y, L.VER_ROW_TEXT.size, 0)]
        )
      ]));
    }
    kit.define(drawVersionsProc, body, 700, 1400);
  }

  // ---------------------------------------------------------------- drawMods
  {
    const body = [
      dt(gv('modsInfo'), 272, 158, 24, 1),
      dt(gv('modsTitle'), 272, 248, 28, 0),
      dt(gv('modMsg'), 272, 630, 26, 2)
    ];
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      const top = L.MOD_ROW_Y(i);
      body.push(S.ifThen(X.not(X.eq(gv('modName' + n), '')), [
        dt(gv('modName' + n), L.MOD_NAME.x, top + L.MOD_NAME.yOff, L.MOD_NAME.size, 0),
        dt(gv('modMeta' + n), L.MOD_META.x, top + L.MOD_META.yOff, L.MOD_META.size, 3)
      ]));
    }
    kit.define(drawModsProc, body, 700, 1800);
  }

  // ---------------------------------------------------------------- drawPacks
  // Same row geometry as the mods screen. The row button label is drawn here so it can
  // read "+ ADD" while browsing and "REMOVE" in the installed list.
  {
    const P = L.SPECIAL.packs.btn;
    const body = [
      dt(gv('packsInfo'), 272, 158, 24, 1),
      dt(gv('packsTitle'), 272, 248, 28, 0),
      dt(gv('packMsg'), 272, 630, 26, 2)
    ];
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      const top = L.MOD_ROW_Y(i);
      body.push(S.ifThen(X.not(X.eq(gv('packName' + n), '')), [
        dt(gv('packName' + n), L.MOD_NAME.x, top + L.MOD_NAME.yOff, L.MOD_NAME.size, 0),
        dt(gv('packMeta' + n), L.MOD_META.x, top + L.MOD_META.yOff, L.MOD_META.size, 3),
        dc(gv('packBtn' + n), P.cx, top + P.yOff, P.size, P.color)
      ]));
    }
    kit.define(drawPacksProc, body, 700, 2600);
  }

  // ---------------------------------------------------------------- drawSettings
  {
    const body = [
      dt(gv('ramInfo'), 296, 200, 72, 1),
      S.ifElse(X.eq(gv('presetText'), 'ON'),
        [dt(gv('presetText'), 296, 372, 56, 1)],
        [dt(gv('presetText'), 296, 372, 56, 2)])
    ];
    for (let i = 0; i < 3; i++) body.push(dt(gv('javaLine' + (i + 1)), 808, 200 + i * 26, 26, 0));
    for (let i = 0; i < 2; i++) body.push(dt(gv('gameDirLine' + (i + 1)), 808, 436 + i * 24, 22, 3));
    kit.define(drawSettingsProc, body, 700, 2200);
  }

  // ---------------------------------------------------------------- drawAccounts
  {
    const A = L.SPECIAL.accounts;
    const body = [dt(gv('accMsg'), A.msg.x, A.msg.y, A.msg.size, A.msg.color)];
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      const top = L.ACC_ROW_Y(i);
      body.push(S.ifThen(X.not(X.eq(gv('accRow' + n), '')), [
        dt(gv('accRow' + n), L.ACC_ROW_TEXT.x, top + L.ACC_ROW_TEXT.yOff, L.ACC_ROW_TEXT.size, 0),
        S.ifThen(X.not(X.eq(gv('accSel' + n), '')), [
          dt(gv('accSel' + n), L.ACC_SEL_TEXT.x, top + L.ACC_SEL_TEXT.yOff, L.ACC_SEL_TEXT.size, 1)
        ])
      ]));
    }
    body.push(dc(gv('accountName'), A.previewName.cx, A.previewName.y, A.previewName.size, A.previewName.color));
    body.push(dc(gv('accountType'), A.previewType.cx, A.previewType.y, A.previewType.size, A.previewType.color));
    body.push(dc(gv('mcVersion'), A.previewVersion.cx, A.previewVersion.y, A.previewVersion.size, A.previewVersion.color));
    body.push(dc(gv('mcTypeText'), A.previewTypeText.cx, A.previewTypeText.y, A.previewTypeText.size, A.previewTypeText.color));
    body.push(dc(gv('modeInfo'), A.previewMode.cx, A.previewMode.y, A.previewMode.size, A.previewMode.color));
    kit.define(drawAccountsProc, body, 700, 2600);
  }

  // ---------------------------------------------------------------- drawLogin
  {
    const P = L.SPECIAL.login;
    const body = [
      dt(gv('loginUrl'), P.url.x, P.url.y, P.url.size, P.url.color),
      dc(gv('loginCode'), P.code.cx, P.code.y, P.code.size, P.code.color),
      S.ifThen(X.eq(gv('loginState'), 'success'), [dt('SIGNED IN - APPROVED!', P.state.x, P.state.y, P.state.size, 1)]),
      S.ifThen(X.eq(gv('loginState'), 'waiting'), [dt('WAITING FOR APPROVAL...', P.state.x, P.state.y, P.state.size, 2)]),
      S.ifThen(X.eq(gv('loginState'), 'error'), [dt('SIGN-IN FAILED', P.state.x, P.state.y, P.state.size, 5)]),
      S.ifThen(X.not(X.or(X.or(X.eq(gv('loginState'), 'success'), X.eq(gv('loginState'), 'waiting')), X.eq(gv('loginState'), 'error'))), [
        dt('READY', P.state.x, P.state.y, P.state.size, 3)
      ]),
      S.ifElse(X.eq(gv('loginState'), 'error'),
        [dt(gv('loginMsg'), P.msg.x, P.msg.y, P.msg.size, 5)],
        [dt(gv('loginMsg'), P.msg.x, P.msg.y, P.msg.size, 0)])
    ];
    kit.define(drawLoginProc, body, 700, 3100);
  }

  // ---------------------------------------------------------------- drawConsole
  {
    const body = [];
    for (let i = 0; i < L.LOG_LINE.count; i++) {
      const line = gv('logLine' + (i + 1));
      const y = L.LOG_LINE.y0 + i * L.LOG_LINE.step;
      body.push(S.ifElse(X.contains(line, 'ERROR'),
        [dt(line, L.LOG_LINE.x, y, L.LOG_LINE.size, 5)],
        [S.ifElse(X.contains(line, 'WARN'),
          [dt(line, L.LOG_LINE.x, y, L.LOG_LINE.size, 2)],
          [dt(line, L.LOG_LINE.x, y, L.LOG_LINE.size, 0)])]));
    }
    kit.define(drawConsoleProc, body, 700, 3600);
  }

  // ---------------------------------------------------------------- redraw
  kit.define(redrawProc, [
    S.penUp(),
    S.penClear(),
    S.ifThen(X.eq(V('screen'), 'home'), [callSpec(drawHomeProc, [])]),
    S.ifThen(X.eq(V('screen'), 'versions'), [callSpec(drawVersionsProc, [])]),
    S.ifThen(X.eq(V('screen'), 'mods'), [callSpec(drawModsProc, [])]),
    S.ifThen(X.eq(V('screen'), 'packs'), [callSpec(drawPacksProc, [])]),
    S.ifThen(X.eq(V('screen'), 'settings'), [callSpec(drawSettingsProc, [])]),
    S.ifThen(X.eq(V('screen'), 'accounts'), [callSpec(drawAccountsProc, [])]),
    S.ifThen(X.eq(V('screen'), 'login'), [callSpec(drawLoginProc, [])]),
    S.ifThen(X.eq(V('screen'), 'console'), [callSpec(drawConsoleProc, [])]),
    callSpec(drawTopbarProc, [])
  ], 40, 40);

  // ---------------------------------------------------------------- click handling helpers
  const ext = (method, a, b) => X.extCall(method, a == null ? '' : a, b == null ? '' : b);
  const goRedraw = () => callSpec(redrawProc, []);

  function hit(hb, actions) {
    return [
      callSpec(hitProc, [V('sx'), V('sy'), hb[0], hb[1], hb[2], hb[3]]),
      S.ifThen(X.eq(V('hit'), 1), actions.concat([S.stopScript()]))
    ];
  }
  function hitIf(hb, extra, actions) {
    const cond = extra ? X.and(X.eq(V('hit'), 1), extra) : X.eq(V('hit'), 1);
    return [
      callSpec(hitProc, [V('sx'), V('sy'), hb[0], hb[1], hb[2], hb[3]]),
      S.ifThen(cond, actions.concat([S.stopScript()]))
    ];
  }
  function goScreen(screen, method, noRedraw) {
    const a = [S.set('screen', screen), S.setBackdrop(V('screen'))];
    if (method) a.push(ext(method));
    if (!noRedraw) a.push(goRedraw());
    return a;
  }
  function askFlow(question, method) {
    return [
      S.set('asking', 1),
      S.ask(question),
      ext(method, X.answer()),
      S.set('asking', 0)
    ];
  }

  // ---------------------------------------------------------------- click script
  const clickBody = [];
  // top-bar account chip always opens Accounts
  clickBody.push(...hit(L.HIT.chip, goScreen('accounts', 'openAccounts')));

  // sidebar navigation
  const NAV_METHOD = {
    home: 'openHome', versions: 'openVersions', mods: 'openMods', packs: 'openPacks',
    settings: 'openSettings', appearance: 'openAppearance', accounts: 'openAccounts', console: 'openConsole'
  };
  L.NAV.forEach((n, i) => {
    clickBody.push(...hit(L.HIT.nav[i], goScreen(n.screen, NAV_METHOD[n.screen])));
  });

  // ---- home
  {
    const H = L.HIT.home;
    clickBody.push(S.ifThen(X.eq(V('screen'), 'home'), [
      ...hit(H.play, [ext('launch')]),
      ...hit(H.verCard, goScreen('versions', 'openVersions')),
      ...hit(H.accCard, goScreen('accounts', 'openAccounts')),
      ...hit(H.setCard, goScreen('settings', 'openSettings')),
      ...hit(H.javaCard, goScreen('settings', 'openSettings'))
    ]));
  }

  // ---- versions
  {
    const VH = L.HIT.versions;
    const body = [
      ...hit(VH.filters.all, [ext('verFilter', 'all')]),
      ...hit(VH.filters.release, [ext('verFilter', 'release')]),
      ...hit(VH.filters.snapshot, [ext('verFilter', 'snapshot')]),
      ...hit(VH.filters.old, [ext('verFilter', 'old')]),
      ...hit(VH.search, askFlow('Search versions (for example 1.20.1, 24w14a, b1.7.3). Leave blank to show every version:', 'verSearch'))
    ];
    for (let i = 0; i < 7; i++) {
      const n = i + 1;
      body.push(...hitIf(VH.row(i), X.not(X.eq(gv('verId' + n), '')), [ext('verSelect', gv('verId' + n))]));
    }
    body.push(...hit(VH.prev, [ext('verPage', '-1')]));
    body.push(...hit(VH.next, [ext('verPage', '1')]));
    clickBody.push(S.ifThen(X.eq(V('screen'), 'versions'), body));
  }

  // ---- mods
  {
    const MH = L.HIT.mods;
    const body = [
      ...hit(MH.search, askFlow('Search Modrinth mods (for example sodium, lithium, jei, shaders, fps):', 'modSearch')),
      ...hit(MH.fps, [ext('modFpsPack')]),
      ...hit(MH.folder, [ext('modOpenFolder')]),
      ...hit(MH.clear, [ext('modClear')])
    ];
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      body.push(...hitIf(MH.add(i), X.not(X.eq(gv('modId' + n), '')), [ext('modInstall', gv('modId' + n))]));
    }
    clickBody.push(S.ifThen(X.eq(V('screen'), 'mods'), body));
  }

  // ---- resource packs
  {
    const PH = L.HIT.packs;
    const body = [
      ...hit(PH.search, askFlow('Search Modrinth resource packs (for example faithful, fresh animations, pvp, low fire):', 'packSearch')),
      ...hit(PH.top, [ext('packBrowse')]),
      ...hit(PH.installed, [ext('packInstalled')]),
      ...hit(PH.folder, [ext('packOpenFolder')])
    ];
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      // Browse rows install the pack; installed rows remove it. packMode comes from the engine view.
      body.push(...hitIf(PH.add(i), X.not(X.eq(gv('packId' + n), '')), [
        S.ifElse(X.eq(gv('packMode'), 'installed'),
          [ext('packRemove', gv('packId' + n))],
          [ext('packInstall', gv('packId' + n))])
      ]));
    }
    clickBody.push(S.ifThen(X.eq(V('screen'), 'packs'), body));
  }

  // ---- settings
  {
    const SH = L.HIT.settings;
    clickBody.push(S.ifThen(X.eq(V('screen'), 'settings'), [
      ...hit(SH.minus, [ext('ramDelta', '-1')]),
      ...hit(SH.plus, [ext('ramDelta', '1')]),
      ...hit(SH.toggle, [ext('togglePreset')]),
      ...hit(SH.presetCard, [ext('togglePreset')]),
      ...hit(SH.openFolder, [ext('openGameFolder')])
    ]));
  }

  // ---- accounts
  {
    const AH = L.HIT.accounts;
    const body = [];
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      body.push(...hitIf(AH.row(i), X.not(X.eq(gv('accRow' + n), '')), [ext('accountSelect', String(i))]));
    }
    body.push(...hit(AH.addOffline, askFlow('Enter an offline username (3-16 letters, numbers or _). No password needed:', 'accountOffline')));
    // start the device-code flow first so the engine state is already "waiting" before the login view is shown
    body.push(...hit(AH.ms, [ext('accountMsStart'), S.set('screen', 'login'), S.setBackdrop(V('screen')), goRedraw()]));
    clickBody.push(S.ifThen(X.eq(V('screen'), 'accounts'), body));
  }

  // ---- login
  {
    const LH = L.HIT.login;
    const back = () => [ext('accountMsCancel'), S.set('screen', 'accounts'), S.setBackdrop(V('screen')), ext('openAccounts'), goRedraw()];
    clickBody.push(S.ifThen(X.eq(V('screen'), 'login'), [
      ...hit(LH.openBrowser, [ext('loginOpen')]),
      ...hit(LH.codeCard, [ext('loginOpen')]),
      ...hit(LH.cancel, back()),
      ...hit(LH.back, back())
    ]));
  }

  kit.script({ op: 'event_whenbroadcastreceived', fields: { BROADCAST_OPTION: 'click' } }, [
    S.set('sx', X.add(X.mouseX(), 640)),
    S.set('sy', X.sub(360, X.mouseY())),
    ...clickBody
  ], 40, 1500);

  // ---------------------------------------------------------------- main loop (on flag)
  kit.script({ op: 'event_whenflagclicked' }, [
    S.set('screen', 'home'),
    S.set('rev', '-1'),
    S.set('lastClick', 0),
    S.set('asking', 0),
    S.set('hit', 0),
    S.setSize(100),
    S.setCostume('blank'),
    S.goto(0, 0),
    S.show(),
    S.setBackdrop('home'),
    ext('init'),
    ext('sync'),
    S.forever([
      S.ifThen(X.not(X.eq(gv('rev'), V('rev'))), [
        S.set('rev', gv('rev')),
        goRedraw()
      ]),
      S.ifThen(X.and(X.eq(V('screen'), 'login'), X.eq(gv('loginState'), 'success')), [
        S.set('screen', 'accounts'),
        S.setBackdrop(V('screen')),
        ext('sync'),
        goRedraw()
      ])
    ])
  ], 40, 720);

  // ---------------------------------------------------------------- mouse poll (second flag script)
  kit.script({ op: 'event_whenflagclicked' }, [
    S.set('lastClick', 0),
    S.forever([
      S.ifElse(X.mouseDown(), [
        S.ifThen(X.eq(V('lastClick'), 0), [
          S.set('lastClick', 1),
          S.ifThen(X.eq(V('asking'), 0), [S.broadcast('click')])
        ])
      ], [
        S.set('lastClick', 0)
      ])
    ])
  ], 520, 720);

  // ---------------------------------------------------------------- FX sprite scripts
  {
    const fk = new Kit(stage, fx);
    const ghost = n => ({ op: 'looks_seteffectto', inputs: { VALUE: n }, fields: { EFFECT: 'GHOST' } });
    const createClone = () => ({ op: 'control_create_clone_of', inputs: { CLONE_OPTION: { k: 'shadow', opcode: 'control_create_clone_of_menu', fields: { CLONE_OPTION: '_myself_' } } } });
    const point = d => ({ op: 'motion_pointindirection', inputs: { DIRECTION: d } });
    const moveSteps = n => ({ op: 'motion_movesteps', inputs: { STEPS: n } });
    const setX = n => ({ op: 'motion_setx', inputs: { X: n } });
    const setY = n => ({ op: 'motion_sety', inputs: { Y: n } });
    const turnRight = n => ({ op: 'motion_turnright', inputs: { DEGREES: n } });
    const costumeNo = () => ({ op: 'looks_costumenumbername', fields: { NUMBER_NAME: 'number' } });
    const sizeNow = () => ({ op: 'looks_size' });
    const xPos = () => ({ op: 'motion_xposition' });
    const yPos = () => ({ op: 'motion_yposition' });

    // Keep FX hidden with zero live clones so WebGL renders only the static backdrop
    // and pen canvas on low-end GPUs (no 19-layer overlapping alpha compositing every frame).
    fk.script({ op: 'event_whenflagclicked' }, [S.hide()], 40, 40);
  }

  // ---------------------------------------------------------------- project.json
  const project = {
    targets: [stage, host, fx],
    monitors: [],
    extensions: ['ryzone', 'pen'],
    extensionURLs: { ryzone: opts.extensionURL || 'http://127.0.0.1:1/extension.js' },
    meta: { semver: '3.0.0', vm: '0.2.0', agent: '' }
  };

  return { project, assets };
}

function writeSb3(outFile, opts) {
  const { project, assets } = buildProject(opts);
  const zip = new AdmZip();
  zip.addFile('project.json', Buffer.from(JSON.stringify(project)));
  for (const [name, buf] of assets) zip.addFile(name, buf);
  const sb3 = zip.toBuffer();
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, sb3);
  return { sb3, project, assets };
}

module.exports = { buildProject, writeSb3 };

if (require.main === module) {
  // make sure backdrops + FX assets exist on disk before the sb3 registers them
  const all = B.buildAll();
  for (const name of Object.keys(all)) fs.writeFileSync(path.join(ASSET_DIR, 'backdrop-' + name + '.svg'), all[name]);
  const fx = B.buildFx();
  for (const name of Object.keys(fx)) fs.writeFileSync(path.join(ASSET_DIR, name), fx[name]);
  if (!fs.existsSync(path.join(ASSET_DIR, 'glyphs.json'))) G.build();
  const out = path.join(__dirname, 'out', 'ryzone-launcher.sb3');
  const { sb3, project, assets } = writeSb3(out, {});
  const host = project.targets[1];
  const fxTarget = project.targets[2];
  console.log('sb3:', out, sb3.length, 'bytes;', assets.size, 'assets;',
    Object.keys(host.blocks).length, 'host blocks;', Object.keys(fxTarget.blocks).length, 'fx blocks;',
    host.costumes.length, 'host costumes;', fxTarget.costumes.length, 'fx costumes;', project.targets[0].costumes.length, 'backdrops');
}
