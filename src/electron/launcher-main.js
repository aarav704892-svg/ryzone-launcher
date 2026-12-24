'use strict';
// Electron main-process glue for RyZone Launcher.
// Loaded from the packager-generated electron-main.js via:
//   require('./engine/launcher-main.js').install({ app, BrowserWindow, ipcMain, shell });

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { createEngine } = require('./engine.js');
const { THEMES, themeInfo } = require('./themes.js');

const electronAll = require('electron');

function envFirst() {
  for (let i = 0; i < arguments.length; i++) {
    const v = process.env[arguments[i]];
    if (v != null && v !== '') return v;
  }
  return '';
}

// Native image helpers handed to the engine for the scanned custom background / icon.
function makeImageTools(nativeImage) {
  return {
    decode(buf) {
      try {
        const img = nativeImage.createFromBuffer(buf);
        if (!img || img.isEmpty()) return null;
        const s = img.getSize();
        if (!s || !s.width || !s.height) return null;
        return { img, width: s.width, height: s.height };
      } catch (e) { return null; }
    },
    pixelStats(img) {
      try {
        const bmp = img.toBitmap();
        if (!bmp || !bmp.length) return null;
        const pixels = Math.floor(bmp.length / 4);
        const step = Math.max(1, Math.floor(pixels / 6000));
        let count = 0, sum = 0, sum2 = 0;
        const colors = new Set();
        for (let p = 0; p < pixels; p += step) {
          const i = p * 4;
          const b = bmp[i], g = bmp[i + 1], r = bmp[i + 2];
          const l = 0.114 * b + 0.587 * g + 0.299 * r;
          sum += l; sum2 += l * l; count++;
          colors.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
        }
        if (!count) return null;
        const mean = sum / count;
        const variance = Math.max(0, sum2 / count - mean * mean);
        return { mean, stddev: Math.sqrt(variance), colors: colors.size };
      } catch (e) { return null; }
    },
    makeBackground(img, W, H) {
      const s = img.getSize();
      const targetRatio = W / H;
      let cw = s.width, ch = Math.round(cw / targetRatio);
      if (ch > s.height) { ch = s.height; cw = Math.round(ch * targetRatio); }
      cw = Math.max(1, Math.min(s.width, cw));
      ch = Math.max(1, Math.min(s.height, ch));
      const x = Math.max(0, Math.round((s.width - cw) / 2));
      const y = Math.max(0, Math.round((s.height - ch) / 2));
      return img.crop({ x, y, width: cw, height: ch }).resize({ width: W, height: H, quality: 'best' }).toJPEG(84);
    },
    makeIconPng(img, size) {
      const s = img.getSize();
      const side = Math.max(1, Math.min(s.width, s.height));
      const x = Math.max(0, Math.round((s.width - side) / 2));
      const y = Math.max(0, Math.round((s.height - side) / 2));
      return img.crop({ x, y, width: side, height: side }).resize({ width: size, height: size, quality: 'best' }).toPNG();
    }
  };
}

function psQuote(s) {
  return "'" + String(s).replace(/'/g, "''") + "'";
}

function install(electron) {
  const app = electron.app;
  const BrowserWindow = electron.BrowserWindow;
  const ipcMain = electron.ipcMain;
  const shell = electron.shell;
  const nativeImage = electron.nativeImage || electronAll.nativeImage;
  const dialog = electron.dialog || electronAll.dialog;

  // Prevent GPU child-process crashes on older Intel iGPUs (e.g. HD 520) and virtual
  // display adapters (e.g. USB Mobile Monitor) without disabling WebGL acceleration.
  try {
    app.commandLine.appendSwitch('disable-gpu-sandbox');
    app.commandLine.appendSwitch('disable-features', 'Vulkan');
  } catch (e) { /* ignore if called after ready */ }

  const THEME_ASSETS_DIR = path.join(__dirname, '..', 'assets', 'themes');
  let engine = null;
  let autoMinimized = false;
  let lastAppliedIcon = '';
  let lastShortcutIcon = '';
  let shortcutBusy = false;
  let pendingShortcutIcon = '';

  function appDataBase() {
    return envFirst('RYZONE_APPDATA', 'AY_LAUNCHER_APPDATA') || app.getPath('appData');
  }

  // Test / portable runs (redirected data dir) must never touch the real Desktop.
  // RYZONE_DESKTOP_DIR points the shortcut at an explicit folder instead (automation / portable).
  function shortcutDisabled() {
    if (envFirst('RYZONE_NO_SHORTCUT', 'AY_LAUNCHER_NO_SHORTCUT') === '1') return true;
    if (envFirst('RYZONE_DESKTOP_DIR')) return false;
    return envFirst('RYZONE_APPDATA', 'AY_LAUNCHER_APPDATA') !== '';
  }

  function rootDirGuess() {
    const base = appDataBase();
    const rz = path.join(base, 'RyZoneLauncher');
    const old = path.join(base, 'AYLauncher');
    if (fs.existsSync(rz)) return rz;
    if (fs.existsSync(old)) return old;
    return rz;
  }

  function readThemeCache() {
    try { return JSON.parse(fs.readFileSync(path.join(rootDirGuess(), 'theme.json'), 'utf8')) || {}; } catch (e) { return {}; }
  }

  // Payload for the renderer before/after the engine is ready (theme variables, loading
  // screen background, custom icon preview, appearance panel previews).
  function cacheBootstrap() {
    const cache = readThemeCache();
    const out = {
      theme: themeInfo(cache.theme || 'red'),
      themes: THEMES.map(t => themeInfo(t.id)),
      hasBg: !!cache.hasBg, hasIcon: !!cache.hasIcon,
      bgStrength: typeof cache.bgStrength === 'number' ? cache.bgStrength : 30,
      rev: cache.rev || 0, bgDataUrl: '', iconDataUrl: ''
    };
    try {
      if (out.hasBg && cache.bgFile && fs.existsSync(cache.bgFile)) {
        out.bgDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(cache.bgFile).toString('base64');
      }
    } catch (e) { /* ignore */ }
    try {
      if (out.hasIcon && cache.iconPng && fs.existsSync(cache.iconPng)) {
        out.iconDataUrl = 'data:image/png;base64,' + fs.readFileSync(cache.iconPng).toString('base64');
      }
    } catch (e) { /* ignore */ }
    if (!out.bgDataUrl) out.hasBg = false;
    if (!out.iconDataUrl) out.hasIcon = false;
    return out;
  }

  function buildBootstrap() {
    try {
      if (engine && engine.config) return engine.getAppearancePayload();
    } catch (e) { /* fall through to cache */ }
    return cacheBootstrap();
  }

  function themeIconPath(themeId) {
    return path.join(THEME_ASSETS_DIR, String(themeId || 'red') + '.ico');
  }

  function resolveIcon(info) {
    if (info && info.hasIcon && info.iconIco && fs.existsSync(info.iconIco)) return info.iconIco;
    const p = themeIconPath(info && info.theme ? info.theme.id : 'red');
    return fs.existsSync(p) ? p : (fs.existsSync(path.join(THEME_ASSETS_DIR, 'red.ico')) ? path.join(THEME_ASSETS_DIR, 'red.ico') : '');
  }

  // Updates the window/taskbar icon, the window background colour and the desktop shortcut.
  function applyAppearance(info) {
    if (!info) return;
    const iconPath = resolveIcon(info);
    const bg = info.theme && info.theme.palette ? info.theme.palette.bg : '#FFE9EA';
    lastAppliedIcon = iconPath;
    try {
      const wins = BrowserWindow.getAllWindows();
      for (const w of wins) {
        if (w.isDestroyed()) continue;
        try { if (iconPath) w.setIcon(iconPath); } catch (e) { /* ignore */ }
        try { w.setBackgroundColor(bg); } catch (e) { /* ignore */ }
      }
    } catch (e) { /* ignore */ }
    updateShortcut(iconPath);
  }

  // Points the desktop shortcut ("RyZone Launcher.lnk") at the launcher exe with the
  // icon for the selected theme / custom icon. Uses PowerShell's WScript.Shell COM.
  function updateShortcut(iconPath) {
    if (shortcutDisabled() || !iconPath || !fs.existsSync(iconPath)) return;
    if (iconPath === lastShortcutIcon && !shortcutBusy) return;
    if (shortcutBusy) { pendingShortcutIcon = iconPath; return; }
    shortcutBusy = true;
    let lnk = '';
    try {
      lnk = path.join(envFirst('RYZONE_DESKTOP_DIR') || app.getPath('desktop'), 'RyZone Launcher.lnk');
      fs.mkdirSync(path.dirname(lnk), { recursive: true });
    } catch (e) { lnk = ''; }
    if (!lnk) { shortcutBusy = false; return; }
    const exe = process.execPath;
    const script = [
      "$ErrorActionPreference='Stop'",
      '$ws = New-Object -ComObject WScript.Shell',
      '$s = $ws.CreateShortcut(' + psQuote(lnk) + ')',
      '$s.TargetPath = ' + psQuote(exe),
      '$s.WorkingDirectory = ' + psQuote(path.dirname(exe)),
      '$s.IconLocation = ' + psQuote(iconPath + ',0'),
      "$s.Description = 'RyZone Launcher'",
      '$s.Save()'
    ].join('; ');
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    let child;
    try {
      child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
        windowsHide: true, stdio: 'ignore'
      });
    } catch (e) {
      shortcutBusy = false;
      return;
    }
    const finish = (ok) => {
      shortcutBusy = false;
      if (ok) {
        lastShortcutIcon = iconPath;
        try { if (engine) engine.log('Desktop shortcut icon updated: ' + path.basename(iconPath)); } catch (e) { /* ignore */ }
      }
      const next = pendingShortcutIcon;
      pendingShortcutIcon = '';
      if (next && next !== lastShortcutIcon) updateShortcut(next);
    };
    child.on('error', () => finish(false));
    child.on('exit', (code) => finish(code === 0));
  }

  function broadcast(view) {
    try {
      const wins = BrowserWindow.getAllWindows();
      for (const w of wins) {
        if (!w.isDestroyed() && w.webContents) w.webContents.send('rz:state', view);
      }
      // While Minecraft runs, get the Electron window out of the way (frees the foreground
      // and lets Chromium throttle the renderer). Restore it automatically when the game exits.
      // RYZONE_NO_MINIMIZE=1 (or the older AY_LAUNCHER_NO_MINIMIZE=1) keeps it visible for tests.
      if (view && envFirst('RYZONE_NO_MINIMIZE', 'AY_LAUNCHER_NO_MINIMIZE') !== '1') {
        if (view.playState === 'running' && !autoMinimized) {
          autoMinimized = true;
          for (const w of wins) {
            try { if (!w.isDestroyed() && !w.isMinimized()) w.minimize(); } catch (e) { /* ignore */ }
          }
        } else if (view.playState !== 'running' && autoMinimized) {
          autoMinimized = false;
          for (const w of wins) {
            try { if (!w.isDestroyed() && w.isMinimized()) w.restore(); } catch (e) { /* ignore */ }
          }
        }
      }
    } catch (e) { /* window not ready yet */ }
  }

  ipcMain.on('rz:call', function (event, method, a, b) {
    if (!engine) return;
    let p;
    try {
      p = engine.handle(String(method == null ? '' : method), a, b);
    } catch (e) {
      try { engine.log('Handler error: ' + e.message); engine.emit(); } catch (e2) { /* ignore */ }
      return;
    }
    if (p && typeof p.then === 'function') {
      p.catch(function (e) {
        try {
          engine.log('Handler error: ' + ((e && e.message) || e));
          engine.setStatus('Error: ' + ((e && e.message) || e), null);
          engine.emit();
        } catch (e2) { /* ignore */ }
      });
    }
  });

  // Synchronous bootstrap for the preload (theme variables before first paint).
  ipcMain.on('rz:bootstrap', function (event) {
    try { event.returnValue = buildBootstrap(); } catch (e) { event.returnValue = null; }
  });

  // Native picture picker for the custom background / custom icon.
  ipcMain.handle('rz:pick-image', async function (event, kind) {
    if (!engine) return { ok: false, message: 'ENGINE IS STILL STARTING' };
    kind = kind === 'icon' ? 'icon' : 'bg';
    let win = null;
    try { win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getAllWindows()[0] || null; } catch (e) { win = null; }
    let res;
    try {
      res = await dialog.showOpenDialog(win, {
        title: kind === 'icon' ? 'Choose a picture for the launcher icon' : 'Choose a background photo',
        properties: ['openFile'],
        filters: [{ name: 'Pictures (PNG, JPG)', extensions: ['png', 'jpg', 'jpeg'] }]
      });
    } catch (e) {
      return { ok: false, message: 'COULD NOT OPEN THE PICTURE PICKER' };
    }
    if (!res || res.canceled || !res.filePaths || !res.filePaths.length) return { ok: false, message: 'CANCELLED' };
    try {
      return await engine.importImage(kind, res.filePaths[0]);
    } catch (e) {
      return { ok: false, message: 'PICTURE IMPORT FAILED: ' + ((e && e.message) || e) };
    }
  });
  // Automation hook: import a known file path without opening the native picker.
  if (envFirst('RYZONE_TEST_HOOKS', 'AY_LAUNCHER_TEST_HOOKS') === '1') {
    ipcMain.handle('rz:import-image', async function (event, kind, filePath) {
      if (!engine) return { ok: false, message: 'ENGINE IS STILL STARTING' };
      try { return await engine.importImage(kind, filePath); }
      catch (e) { return { ok: false, message: 'PICTURE IMPORT FAILED: ' + ((e && e.message) || e) }; }
    });
    ipcMain.handle('rz:import-skin', async function (event, filePath) {
      if (!engine) return { ok: false, message: 'ENGINE IS STILL STARTING' };
      try { return await engine.importSkin(filePath); }
      catch (e) { return { ok: false, message: 'SKIN IMPORT FAILED: ' + ((e && e.message) || e) }; }
    });
  }

  // ---- Skins Studio IPC ----
  ipcMain.handle('rz:skins', function () {
    if (!engine) return { builtins: [], customs: [], active: null, accountType: 'none', rev: 0 };
    try { return engine.getSkinsPayload(); } catch (e) { return { builtins: [], customs: [], active: null, accountType: 'none', rev: 0, error: String(e.message || e) }; }
  });
  ipcMain.handle('rz:pick-skin', async function (event) {
    if (!engine) return { ok: false, message: 'ENGINE IS STILL STARTING' };
    let win = null;
    try { win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getAllWindows()[0] || null; } catch (e) { win = null; }
    let res;
    try {
      res = await dialog.showOpenDialog(win, {
        title: 'Choose a Minecraft skin PNG (64x64 or 64x32)',
        properties: ['openFile'],
        filters: [{ name: 'Minecraft Skin PNG', extensions: ['png'] }]
      });
    } catch (e) { return { ok: false, message: 'COULD NOT OPEN FILE PICKER' }; }
    if (!res || res.canceled || !res.filePaths || !res.filePaths.length) return { ok: false, message: 'CANCELLED' };
    try { return await engine.importSkin(res.filePaths[0]); }
    catch (e) { return { ok: false, message: 'SKIN IMPORT FAILED: ' + ((e && e.message) || e) }; }
  });
  ipcMain.handle('rz:apply-skin', async function (event, payload) {
    if (!engine) return { ok: false, message: 'ENGINE IS STILL STARTING' };
    try { return await engine.applySkin(payload); }
    catch (e) { return { ok: false, message: String(e.message || e) }; }
  });
  ipcMain.handle('rz:delete-skin', function (event, id) {
    if (!engine) return { ok: false, message: 'ENGINE IS STILL STARTING' };
    try { return engine.deleteCustomSkin(id); }
    catch (e) { return { ok: false, message: String(e.message || e) }; }
  });
  ipcMain.handle('rz:reset-skin', function () {
    if (!engine) return { ok: false, message: 'ENGINE IS STILL STARTING' };
    try { return engine.resetSkin(); }
    catch (e) { return { ok: false, message: String(e.message || e) }; }
  });
  ipcMain.handle('rz:open-discord', function () {
    if (!engine) return { ok: false };
    try { return engine.openDiscord(); } catch (e) { return { ok: false, message: String(e.message || e) }; }
  });
  ipcMain.handle('rz:toggle-vip-cape', function () {
    if (!engine) return { ok: false };
    try { return engine.toggleVipCape(); } catch (e) { return { ok: false, message: String(e.message || e) }; }
  });

  app.whenReady().then(function () {
    try {
      engine = createEngine({
        // RYZONE_APPDATA (or AY_LAUNCHER_APPDATA) lets tests/portable setups redirect the data dir.
        appDataDir: appDataBase(),
        sendState: broadcast,
        imageTools: makeImageTools(nativeImage),
        onAppearance: applyAppearance,
        openExternal: function (url) {
          // RYZONE_NO_BROWSER / AY_LAUNCHER_NO_BROWSER is a test hook: never open real browser windows.
          if (envFirst('RYZONE_NO_BROWSER', 'AY_LAUNCHER_NO_BROWSER')) return;
          try { shell.openExternal(url); } catch (e) { /* ignore */ }
        },
        openFolder: function (dir) {
          try {
            const r = shell.openPath(dir);
            if (r && typeof r.catch === 'function') r.catch(function () {});
          } catch (e) { /* ignore */ }
        }
      });
      // Apply the cached theme/icon straight away so the window icon matches during startup.
      try {
        const cache = readThemeCache();
        applyAppearance({
          theme: themeInfo(cache.theme || 'red'),
          hasIcon: !!cache.hasIcon,
          iconIco: cache.iconIco || ''
        });
      } catch (e) { /* ignore */ }
      const wc = require('electron').webContents;
      if (wc && wc.getAllWebContents) {
        for (const contents of wc.getAllWebContents()) {
          try { contents.setWindowOpenHandler(function () { return { action: 'deny' }; }); } catch (e) { /* ignore */ }
        }
      }
      console.log('[RyZone] Launcher engine attached. Data dir: ' + engine.rootDir);
    } catch (e) {
      console.error('[RyZone] Engine failed to start', e);
    }
  });

  app.on('browser-window-created', function (event, win) {
    try {
      win.setMenuBarVisibility(false);
      win.setTitle('RyZone Launcher');
      win.on('page-title-updated', function (e) { e.preventDefault(); });
      if (lastAppliedIcon && fs.existsSync(lastAppliedIcon)) {
        try { win.setIcon(lastAppliedIcon); } catch (e) { /* ignore */ }
      }
    } catch (e) { /* ignore */ }
  });

  app.on('before-quit', function () {
    try { if (engine && engine.msPoll) engine.msPoll.cancelled = true; } catch (e) { /* ignore */ }
  });
}

module.exports = { install };
