'use strict';
// Full build: generate assets -> assemble .sb3 -> TurboWarp Packager (electron-win64)
// -> patch Electron main/preload -> copy the Node engine -> dist/RyZone Launcher/RyZoneLauncher.exe

const fs = require('fs');
const path = require('path');
const http = require('http');
const AdmZip = require('adm-zip');
const Packager = require('@turbowarp/packager');

const BUILD_DIR = __dirname;
const ROOT = path.join(__dirname, '..');
const ASSET_DIR = path.join(BUILD_DIR, 'assets');
const OUT_DIR = path.join(BUILD_DIR, 'out');
const DIST_DIR = path.join(ROOT, 'dist', 'RyZone Launcher');

const backdropGen = require('./gen-backdrops.js');
const glyphGen = require('./gen-glyphs.js');
const loadingArt = require('./gen-loading-art.js');
const { writeSb3 } = require('./build-project.js');

function log(...a) { console.log('[build]', ...a); }

const DIST_README = [
  'RyZone Launcher 2.5.0 (Red & White Turbo Edition)',
  'Made by Aarav · Project Owner: Aarav',
  '=================================================',
  '1) Keep this whole folder together: RyZoneLauncher.exe needs resources\\ and the DLLs next to it.',
  '2) Run RyZoneLauncher.exe.',
  '3) Accounts -> ADD OFFLINE ACCOUNT (username only) or SIGN IN WITH MICROSOFT.',
  '4) Versions -> choose any Minecraft version (releases, snapshots, old beta/alpha).',
  '5) Home -> PLAY. The first launch downloads Java + game files, so it needs internet.',
  '',
  'Mods & FPS (sidebar): browse Modrinth mods for the selected version with their pictures,',
  'install one with + ADD (dependencies are resolved automatically), or install the Turbo FPS pack.',
  'Resource Packs (sidebar): browse Modrinth resource packs for the selected version with their',
  'pictures, + ADD downloads the .zip and enables it in options.txt automatically; the INSTALLED',
  'button lists installed packs and lets you REMOVE them again.',
  '',
  'Appearance (sidebar): pick one of six colour themes (Red & White is the default), or set your',
  'own background photo and custom launcher icon. The window, taskbar and desktop shortcut icon',
  'change to match the chosen theme, or use your custom icon when one is set. Every custom picture',
  'is scanned on-device before use: PNG or JPG only, max 15 MB, real decode, blank-image check,',
  'then re-saved without metadata. The scan is a technical safety check, not a content classifier,',
  'so please choose a picture that is appropriate for your desktop.',
  '',
  'Turbo preset (ON by default): the first PLAY installs/upgrades the FPS + chunk mod pack',
  '(Sodium, ImmediatelyFast, Lithium, FerriteCore, EntityCulling, C2ME, ScalableLux, Noisium,',
  'ModernFix and more - up to 15 mods when available for your Minecraft version), tunes G1GC flags,',
  'applies a low-end video profile (1280x720 window, render distance 6, clouds off, fast graphics,',
  'instant chunk fade-in, no anisotropic filtering, vsync off, 260 FPS cap), AND automatically',
  'tunes mod configs (Sodium block-face/entity/fog culling ON + optimal chunk builder threads,',
  'MoreCulling FAST leaves, EntityCulling 64-block range, ImmediatelyFast batching).',
  'Press F11 in-game for fullscreen. The launcher minimizes itself while Minecraft runs and comes',
  'back when the game exits. Turn the preset OFF in Settings for vanilla, untuned launches.',
  '',
  'Game files:     %APPDATA%\\.ryzone',
  'Launcher data:  %APPDATA%\\RyZoneLauncher',
  'Existing AY Launcher folders (%APPDATA%\\AYLauncher and %APPDATA%\\.aylauncher) are moved',
  'to the new names automatically on first start, so your accounts, mods and worlds carry over.',
  '',
  'Full documentation, build notes and honest limitations: README.md in the project root.',
  'Open "licenses.html" for open source software used by the app.',
  '© 2026 Aarav. Not affiliated with Mojang Studios or Microsoft.',
  ''
].join('\r\n');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name), d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function patchMain(file) {
  let src = fs.readFileSync(file, 'utf8');
  const anchor = "const path = require('path');";
  if (!src.includes(anchor)) throw new Error('anchor not found in electron-main.js');
  if (!src.includes('launcher-main.js')) {
    src = src.replace(anchor, anchor + "\n// RyZone Launcher engine (attached after packaging)\nrequire('./engine/launcher-main.js').install({ app, BrowserWindow, ipcMain, shell });");
  }
  // Low-end tuning for the Electron shell itself:
  // - paint the bright backdrop colour before the first frame (no dark flash on startup)
  // - allow Chromium to throttle the renderer while the launcher is minimized during gameplay
  src = src.replace('backgroundColor: "#000000"', 'backgroundColor: "#FFE9EA"');
  src = src.replace('backgroundThrottling: false', 'backgroundThrottling: true');
  // Avoid blocking modal popups when Chromium automatically restarts a recoverable
  // GPU or Utility child process (common on older Intel iGPUs / virtual display drivers).
  const childCrashAnchor = "app.on('child-process-gone', (event, details) => {";
  if (src.includes(childCrashAnchor) && !src.includes('GPU process restarted')) {
    src = src.replace(
      childCrashAnchor,
      childCrashAnchor + "\n  if (details.reason === 'clean-exit' || details.reason === 'killed') return;\n  if (details.type === 'GPU' || details.type === 'Utility') {\n    console.warn('[RyZone] ' + details.type + ' process restarted:', details.reason, details.exitCode);\n    return;\n  }"
    );
  }
  const renderCrashAnchor = "app.on('render-process-gone', (event, webContents, details) => {";
  if (src.includes(renderCrashAnchor) && !src.includes("details.reason === 'clean-exit'")) {
    src = src.replace(
      renderCrashAnchor,
      renderCrashAnchor + "\n  if (details.reason === 'clean-exit' || details.reason === 'killed') return;"
    );
  }
  fs.writeFileSync(file, src);
}

const PRELOAD_BRIDGE = '\n' + fs.readFileSync(path.join(ROOT, 'src', 'electron', 'preload-bridge.js'), 'utf8');

function patchPreload(file) {
  let src = fs.readFileSync(file, 'utf8');
  if (!src.includes("contextBridge.exposeInMainWorld('RyZoneLauncher'")) {
    src += PRELOAD_BRIDGE;
  }
  fs.writeFileSync(file, src);
}

// ---- startup loading screen ---------------------------------------------------
// TurboWarp's packaged index.html shows only a thin progress bar on a flat colour while
// the Scratch VM boots. Replace that blank screen with a branded red/white loader:
// pixel-art "screenshots" (embedded as data: URIs), rotating launcher fun facts and a
// styled progress bar that still uses the packager's own #loading-inner element.
const LOAD_FACTS = [
  'The whole RyZone interface is a real Scratch 3 project: pen-drawn text from 673 glyph costumes over 9 hand-built backdrops.',
  'Six colour themes ship with RyZone: the default Red & White plus Ocean Blue, Emerald, Royal Purple, Sunset Orange and Bubblegum - the desktop shortcut icon changes to match.',
  'Your own photo can become the launcher background, and your own picture can replace the RZ icon on the window, taskbar and desktop shortcut.',
  'Every custom photo and icon is scanned before use: real file type, 15 MB cap, real decode, blank-image check, then re-saved with metadata stripped.',
  'The Turbo FPS pack installs up to 15 optimization mods (Sodium, Lithium, FerriteCore, C2ME, EntityCulling, MoreCulling, ImmediatelyFast and more), plus every dependency, in one click.',
  'Mods are stored per Minecraft version, so switching from 1.20.1 to 26.4.1 never mixes them up.',
  'Resource packs show their Modrinth picture before you install; RyZone drops the .zip in and enables it in options.txt for you.',
  'Offline accounts need only a username. The UUID uses Minecraft\'s own OfflinePlayer formula, so worlds still recognise you.',
  'Java downloads itself: Java 8 for old versions, 17 for 1.17-1.20.4 and 21 for 1.20.5 and newer.',
  'Before every PLAY the low-end preset tunes render distance, graphics and particles, then the launcher gets out of the game\'s way.',
  'After the first launch of a version, RyZone keeps working offline: the version list is cached and game files are reused.'
];
const LOAD_STATES = [
  'STARTING THE ENGINE...',
  'LOADING SCRATCH BLOCKS...',
  'WAKING UP 673 GLYPHS...',
  'READING YOUR WORLDS...',
  'ALMOST READY TO PLAY...'
];
const LOADING_CSS = `
    /* ---- RyZone startup loading screen ---- */
    #loading.rz-loading {
      display: flex;
      background:
        linear-gradient(180deg, rgba(18, 6, 12, 0.60) 0%, rgba(18, 6, 12, 0.46) 100%),
        var(--rz-load-photo, none) center / cover no-repeat,
        radial-gradient(900px 520px at 84% 8%, rgba(255, 255, 255, 0.22), transparent 62%),
        radial-gradient(760px 520px at 4% 100%, rgba(43, 10, 16, 0.5), transparent 66%),
        linear-gradient(135deg, var(--rz-a, #E11D48) 0%, var(--rz-b, #D90429) 40%, var(--rz-c, #8F0B20) 100%);
      color: #FFFFFF;
      overflow: hidden;
      padding: 30px 44px;
      box-sizing: border-box;
    }
    #loading.rz-loading::before {
      content: '';
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.055) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.055) 1px, transparent 1px);
      background-size: 34px 34px;
      pointer-events: none;
    }
    .rz-load-wrap {
      position: relative;
      z-index: 1;
      display: flex;
      gap: 40px;
      width: 100%;
      height: 100%;
      align-items: stretch;
      text-align: left;
    }
    .rz-load-left {
      flex: 1 1 53%;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 22px;
    }
    .rz-load-right {
      flex: 1 1 47%;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 16px;
    }
    .rz-load-brand { display: flex; align-items: center; gap: 16px; }
    .rz-load-logo {
      flex: none;
      width: 66px;
      height: 66px;
      border-radius: 17px;
      background: linear-gradient(180deg, var(--rz-on, #FF6B7A), var(--rz-c, #C40E2E));
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      border: 2px solid rgba(255, 255, 255, 0.9);
      box-shadow: 0 12px 26px rgba(43, 10, 16, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      font: 800 30px/1 'Segoe UI', Tahoma, sans-serif;
      letter-spacing: 1px;
      color: #FFFFFF;
    }
    .rz-load-title {
      font: 800 42px/1.02 'Segoe UI', Tahoma, sans-serif;
      letter-spacing: -0.8px;
      white-space: nowrap;
    }
    .rz-load-title span { font-weight: 200; opacity: 0.94; }
    .rz-load-sub {
      margin-top: 6px;
      font: 700 11px/1 Consolas, 'Courier New', monospace;
      letter-spacing: 2.4px;
      color: var(--rz-soft, #FFE4E6);
    }
    .rz-load-pills { margin-left: auto; display: flex; gap: 8px; align-self: flex-start; }
    .rz-load-pills span {
      font: 800 10px/1 'Segoe UI', Tahoma, sans-serif;
      letter-spacing: 1.2px;
      padding: 7px 11px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.5);
      white-space: nowrap;
    }
    .rz-load-status {
      background: rgba(43, 10, 16, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.26);
      border-radius: 16px;
      padding: 17px 20px 15px;
      box-shadow: 0 14px 30px rgba(43, 10, 16, 0.25);
    }
    .rz-load-status-row {
      display: flex;
      align-items: center;
      gap: 10px;
      font: 800 13px/1 'Segoe UI', Tahoma, sans-serif;
      letter-spacing: 1.7px;
    }
    .rz-spinner {
      flex: none;
      width: 14px;
      height: 14px;
      border-radius: 4px;
      background: #FFFFFF;
      box-shadow: 0 0 12px rgba(255, 255, 255, 0.7);
      will-change: transform;
      animation: rz-spin 1.2s linear infinite;
    }
    @keyframes rz-spin { to { transform: rotate(360deg); } }
    .rz-load-bar {
      margin-top: 14px;
      height: 13px;
      border-radius: 8px;
      background: rgba(43, 10, 16, 0.5);
      border: 1px solid rgba(255, 255, 255, 0.4);
      overflow: hidden;
    }
    .rz-load-bar-fill {
      height: 100%;
      width: 10%;
      min-width: 10%;
      border-radius: 8px;
      background: repeating-linear-gradient(135deg, #FFFFFF 0 8px, var(--rz-blush, #FFD1D6) 8px 16px);
      box-shadow: 0 0 12px rgba(255, 255, 255, 0.55);
      transition: width 0.35s ease;
      animation: rz-bar-pulse 1.3s ease-in-out infinite alternate;
    }
    @keyframes rz-bar-pulse {
      from { opacity: 0.82; }
      to { opacity: 1; }
    }
    .rz-load-hint {
      margin-top: 10px;
      font: 500 12px/1.45 'Segoe UI', Tahoma, sans-serif;
      color: var(--rz-soft, #FFD6DA);
    }
    .rz-fact-card {
      background: rgba(255, 255, 255, 0.97);
      color: #2B0A10;
      border-radius: 16px;
      padding: 15px 20px 13px;
      border: 1px solid #FFFFFF;
      box-shadow: 0 16px 36px rgba(43, 10, 16, 0.38);
    }
    .rz-fact-head {
      display: flex;
      align-items: center;
      gap: 8px;
      font: 800 10.5px/1 Consolas, 'Courier New', monospace;
      letter-spacing: 2.2px;
      color: var(--rz-b, #D90429);
    }
    .rz-fact-head::before {
      content: '';
      width: 9px;
      height: 9px;
      border-radius: 2px;
      background: var(--rz-b, #D90429);
      box-shadow: 0 0 0 3px var(--rz-soft, #FFE4E6);
    }
    .rz-fact-text {
      margin-top: 9px;
      min-height: 70px;
      font: 600 16.5px/1.42 'Segoe UI', Tahoma, sans-serif;
      color: #2B0A10;
      transition: opacity 0.2s ease;
    }
    .rz-fact-dots { display: flex; gap: 6px; margin-top: 6px; }
    .rz-fact-dots i { width: 18px; height: 4px; border-radius: 2px; background: var(--rz-blush, #FFD1D6); }
    .rz-fact-dots i.on { background: var(--rz-b, #D90429); }
    .rz-load-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .rz-photo {
      margin: 0;
      padding: 8px 8px 0;
      background: #FFFFFF;
      border-radius: 10px;
      box-shadow: 0 10px 20px rgba(43, 10, 16, 0.34);
      transform: rotate(-1.8deg);
    }
    .rz-photo:nth-child(2) { transform: rotate(1.6deg); }
    .rz-photo:nth-child(3) { transform: rotate(1.2deg); }
    .rz-photo:nth-child(4) { transform: rotate(-1.4deg); }
    .rz-photo img {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 10;
      object-fit: cover;
      border-radius: 5px;
      image-rendering: pixelated;
      user-select: none;
      -webkit-user-drag: none;
    }
    .rz-photo figcaption {
      padding: 8px 2px 9px;
      text-align: center;
      text-transform: uppercase;
      font: 800 9.5px/1 'Segoe UI', Tahoma, sans-serif;
      letter-spacing: 1.5px;
      color: var(--rz-deep, #7F1024);
    }
    .rz-load-tip {
      text-align: center;
      font: 700 10px/1 Consolas, 'Courier New', monospace;
      letter-spacing: 2.2px;
      color: var(--rz-soft, #FFE4E6);
      opacity: 0.92;
    }
`;

function patchLoading(file) {
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes('rz-loading-style')) return;
  const scenes = loadingArt.scenes();
  const dataUri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
  const photos = scenes.map(s =>
    '      <figure class="rz-photo"><img alt="" draggable="false" src="' + dataUri(s.svg) + '"><figcaption>' + s.label + '</figcaption></figure>'
  ).join('\n');
  const block = [
    '<div id="loading" class="screen rz-loading">',
    '  <div class="rz-load-wrap">',
    '    <div class="rz-load-left">',
    '      <div class="rz-load-brand">',
    '        <div class="rz-load-logo">RZ</div>',
    '        <div>',
    '          <div class="rz-load-title">RyZone <span>Launcher</span></div>',
    '          <div class="rz-load-sub" id="rz-load-sub">RED &amp; WHITE // TURBO 2.5.0</div>',
    '        </div>',
    '        <div class="rz-load-pills"><span>TURBO</span><span>v2.5.0</span></div>',
    '      </div>',
    '      <div class="rz-load-status">',
    '        <div class="rz-load-status-row"><span class="rz-spinner"></span><span id="rz-load-state">' + LOAD_STATES[0] + '</span></div>',
    '        <div class="rz-load-bar"><div id="loading-inner" class="rz-load-bar-fill"></div></div>',
    '        <div class="rz-load-hint">Scratch 3 interface + Node engine &middot; first launch downloads Java and game files</div>',
    '      </div>',
    '      <div class="rz-fact-card">',
    '        <div class="rz-fact-head">DID YOU KNOW?</div>',
    '        <div id="rz-fact-text" class="rz-fact-text">' + LOAD_FACTS[0] + '</div>',
    '        <div id="rz-fact-dots" class="rz-fact-dots"></div>',
    '      </div>',
    '    </div>',
    '    <div class="rz-load-right">',
    '      <div class="rz-load-grid">',
    photos,
    '      </div>',
    '      <div class="rz-load-tip">LOADING MINECRAFT &middot; <b>HOLD TIGHT</b></div>',
    '    </div>',
    '  </div>',
    '  <noscript>Enable JavaScript</noscript>',
    '  <script>',
    '  (function () {',
    '    var facts = ' + JSON.stringify(LOAD_FACTS) + ';',
    '    var states = ' + JSON.stringify(LOAD_STATES) + ';',
    '    var factEl = document.getElementById("rz-fact-text");',
    '    var dotsEl = document.getElementById("rz-fact-dots");',
    '    var stateEl = document.getElementById("rz-load-state");',
    '    var dots = [];',
    '    if (dotsEl) { for (var i = 0; i < facts.length; i++) { var d = document.createElement("i"); if (i === 0) d.className = "on"; dotsEl.appendChild(d); dots.push(d); } }',
    '    var fi = 0, si = 0;',
    '    setInterval(function () {',
    '      if (!factEl) return;',
    '      factEl.style.opacity = "0";',
    '      setTimeout(function () {',
    '        fi = (fi + 1) % facts.length;',
    '        factEl.textContent = facts[fi];',
    '        factEl.style.opacity = "1";',
    '        for (var j = 0; j < dots.length; j++) dots[j].className = j === fi ? "on" : "";',
    '      }, 200);',
    '    }, 4300);',
    '    setInterval(function () {',
    '      if (!stateEl) return;',
    '      si = (si + 1) % states.length;',
    '      stateEl.textContent = states[si];',
    '    }, 1500);',
    '  })();',
    '  </script>',
    '</div>'
  ].join('\n');
  html = html.replace('</head>', '  <style id="rz-loading-style">' + LOADING_CSS + '  </style>\n</head>');
  const a = html.indexOf('<div id="loading"');
  const b = html.indexOf('<div id="error"');
  if (a < 0 || b < 0 || b < a) throw new Error('loading screen markers not found in index.html');
  html = html.slice(0, a) + block + '\n\n  ' + html.slice(b);
  fs.writeFileSync(file, html);
}

// Replaces the default Electron icon (and version strings) inside the Windows exe.
async function patchExe(exePath, icoBuf) {
  const R = await require('resedit/cjs').load();
  const exe = R.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = R.NtExecutableResource.from(exe);
  const iconFile = R.Data.IconFile.from(icoBuf);
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  if (!groups.length) throw new Error('no icon group found in ' + exePath);
  for (const grp of groups) {
    R.Resource.IconGroupEntry.replaceIconsForResource(
      res.entries, grp.id, grp.lang, iconFile.icons.map(i => i.data));
  }
  const viList = R.Resource.VersionInfo.fromEntries(res.entries);
  for (const vi of viList) {
    const langs = vi.getAllLanguagesForStringValues();
    for (const lang of langs) {
      vi.setStringValues(lang, {
        CompanyName: 'Aarav',
        FileDescription: 'RyZone Launcher',
        ProductName: 'RyZone Launcher',
        OriginalFilename: 'RyZoneLauncher.exe',
        InternalName: 'RyZoneLauncher',
        LegalCopyright: '© 2026 Aarav'
      });
    }
    vi.setFileVersion(2, 5, 0, 0, 1033);
    vi.setProductVersion(2, 5, 0, 0, 1033);
  }
  if (viList.length) viList.forEach(vi => vi.outputToResourceEntries(res.entries));
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
}

function copyEngine(appDir) {
  const engineDir = path.join(appDir, 'engine');
  fs.mkdirSync(engineDir, { recursive: true });
  for (const f of ['util.js', 'mc.js', 'themes.js', 'engine.js', 'launcher-main.js']) {
    const src = f === 'launcher-main.js'
      ? path.join(ROOT, 'src', 'electron', 'launcher-main.js')
      : path.join(ROOT, 'src', 'engine', f);
    fs.copyFileSync(src, path.join(engineDir, f));
  }
  // adm-zip (engine dependency, plain JS, no transitive deps)
  const admSrc = path.join(BUILD_DIR, 'node_modules', 'adm-zip');
  const admDst = path.join(appDir, 'node_modules', 'adm-zip');
  copyDir(admSrc, admDst);
  // Theme icons (.ico + .png per colour theme) used for the window and desktop shortcut.
  copyDir(path.join(ASSET_DIR, 'themes'), path.join(appDir, 'assets', 'themes'));
  // 30 built-in 64x64 Minecraft skins + catalog.json for the Skins Studio.
  const skinsSrc = path.join(ROOT, 'src', 'assets', 'skins');
  if (fs.existsSync(skinsSrc)) copyDir(skinsSrc, path.join(appDir, 'assets', 'skins'));
  // Bundled RyZone Client Fabric mod (Feather-style in-game UI for MC 26.3+).
  const clientSrc = path.join(ROOT, 'src', 'assets', 'client');
  if (fs.existsSync(clientSrc)) copyDir(clientSrc, path.join(appDir, 'assets', 'client'));
  // Bundled RyZone VIP Discord Cape.
  const capesSrc = path.join(ROOT, 'src', 'assets', 'capes');
  if (fs.existsSync(capesSrc)) copyDir(capesSrc, path.join(appDir, 'assets', 'capes'));
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(ASSET_DIR, { recursive: true });

  // 1) static art + glyph costumes
  log('generating backdrops and glyph costumes...');
  const backdrops = backdropGen.buildAll();
  for (const name of Object.keys(backdrops)) {
    fs.writeFileSync(path.join(ASSET_DIR, 'backdrop-' + name + '.svg'), backdrops[name]);
  }
  const fxAssets = backdropGen.buildFx();
  for (const name of Object.keys(fxAssets)) {
    fs.writeFileSync(path.join(ASSET_DIR, name), fxAssets[name]);
  }
  const glyphMeta = glyphGen.build();
  log('backdrops:', Object.keys(backdrops).length, 'glyph costumes:', glyphMeta.costumes.length);

  // 1b) app icon
  const iconBuf = require('./gen-icon.js').buildIcon(path.join(ASSET_DIR, 'icon.png')).png;
  const iconIco = fs.readFileSync(path.join(ASSET_DIR, 'icon.ico'));
  const themeIcons = require('./gen-icon.js').buildThemeIcons(path.join(ASSET_DIR, 'themes'));
  log('theme icons:', Object.keys(themeIcons).join(', '));
  const skinsCatalog = require('./gen-skins.js').buildAllSkins();
  log('built-in skins:', skinsCatalog.length);

  // 2) extension source over a throw-away local HTTP server
  const extSource = fs.readFileSync(path.join(ROOT, 'src', 'extension.js'), 'utf8');
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' });
    res.end(extSource);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const extUrl = 'http://127.0.0.1:' + server.address().port + '/extension.js';

  // 3) Scratch project
  const sb3Path = path.join(OUT_DIR, 'ryzone-launcher.sb3');
  const { sb3, project } = writeSb3(sb3Path, { extensionURL: extUrl, glyphMeta });
  log('sb3 written:', sb3Path, sb3.length, 'bytes,', project.targets[1].blocks ? Object.keys(project.targets[1].blocks).length : 0, 'blocks');

  // 4) package with TurboWarp Packager
  try {
    const loaded = await Packager.loadProject(sb3);
    log('analysis: extensions =', JSON.stringify(loaded.analysis.extensions));
    const packager = new Packager.Packager();
    packager.project = loaded;
    const o = packager.options;
    o.target = 'electron-win64';
    o.stageWidth = 1280;
    o.stageHeight = 720;
    o.resizeMode = 'preserve-ratio';
    o.autoplay = true;
    o.framerate = 30;
    o.turbo = false;
    o.compiler.enabled = true;
    if ('highQualityPen' in o) o.highQualityPen = false;
    if ('interpolation' in o) o.interpolation = false;
    o.app.packageName = 'RyZoneLauncher';
    o.app.icon = new Packager.Image('image/png', iconBuf);
    o.app.windowTitle = 'RyZone Launcher';
    o.app.version = '2.5.0';
    o.app.escapeBehavior = 'unfullscreen-only';
    o.app.backgroundThrottling = true;
    o.appearance.background = '#FFE9EA';
    packager.addEventListener('progress', e => {
      const d = e.detail || {};
      if (d.stage === 'packaging' || d.stage === 'zip') log('packager:', d.stage, d.progress != null ? Math.round(d.progress * 100) + '%' : '');
    });
    const result = await packager.package();
    log('packaged:', result.filename, result.type, result.data.length, 'bytes');
    fs.writeFileSync(path.join(OUT_DIR, 'RyZoneLauncher-electron-win64.zip'), Buffer.from(result.data));
  } finally {
    server.close();
  }

  // 5) extract, patch, add engine
  const zip = new AdmZip(path.join(OUT_DIR, 'RyZoneLauncher-electron-win64.zip'));
  const stageDir = path.join(OUT_DIR, 'stage');
  fs.rmSync(stageDir, { recursive: true, force: true });
  zip.extractAllTo(stageDir, true);
  let appRoot = stageDir;
  const top = fs.readdirSync(stageDir, { withFileTypes: true }).filter(e => e.isDirectory());
  if (top.length === 1) appRoot = path.join(stageDir, top[0].name);

  const appDir = path.join(appRoot, 'resources', 'app');
  if (!fs.existsSync(appDir)) throw new Error('resources/app not found in packaged zip: ' + appRoot);
  patchMain(path.join(appDir, 'electron-main.js'));
  patchPreload(path.join(appDir, 'electron-preload.js'));
  patchLoading(path.join(appDir, 'index.html'));
  copyEngine(appDir);

  // 5b) exe icon + version info
  await patchExe(path.join(appRoot, 'RyZoneLauncher.exe'), iconIco);
  log('exe icon and version info patched');

  // 6) copy to dist
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });
  copyDir(appRoot, DIST_DIR);
  fs.writeFileSync(path.join(DIST_DIR, 'README.txt'), DIST_README);
  log('dist ready:', DIST_DIR);
  const exe = path.join(DIST_DIR, 'RyZoneLauncher.exe');
  log('exe exists:', fs.existsSync(exe), fs.existsSync(exe) ? fs.statSync(exe).size + ' bytes' : '');
})().catch(e => { console.error('[build] FAILED', e); process.exit(1); });
