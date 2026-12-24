'use strict';
// RyZone Launcher engine: everything that touches the network, disk, accounts and the game process.
// Pure Node (no Electron imports) so it can be unit-tested from a CLI harness.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const AdmZip = require('adm-zip');
const U = require('./util.js');
const MC = require('./mc.js');
const { THEMES, themeById, isValidTheme, themeInfo } = require('./themes.js');

const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const RESOURCES_URL = 'https://resources.download.minecraft.net/';
const LIBRARIES_URL = 'https://libraries.minecraft.net/';
const FABRIC_META = 'https://meta.fabricmc.net/v2';
const MODRINTH = 'https://api.modrinth.com/v2';
const MODRINTH_HEADERS = { 'User-Agent': U.UA, 'Accept': 'application/json' };
const ADOPTIUM = 'https://api.adoptium.net/v3';
const APP_VERSION = '2.5.0';
const DISCORD_INVITE_URL = 'https://discord.gg/TCbmJw6cKc';
const SKIN_PACK_FILE = 'RyZoneSkin.zip';
const MS_SKIN_UPLOAD_URL = 'https://api.minecraftservices.com/minecraft/profile/skins';
const DEFAULT_SKIN_NAMES = ['steve', 'alex', 'ari', 'efe', 'kai', 'makena', 'noor', 'sunny', 'zuri'];
const UPDATE_CHECK_URL = 'https://api.github.com/repos/aarav704892-svg/ryzone-launcher/releases/latest';
const UPDATE_FALLBACK_URL = 'https://github.com/aarav704892-svg/ryzone-launcher/releases/latest';
const LIST_LIMIT = 25;
const MS_CLIENT_ID = process.env.AY_MS_CLIENT_ID || 'c36a9fb6-4f2a-41ff-90bd-ae7cc92031eb';
const MS_SCOPE = 'XboxLive.signin offline_access';
const MS_DEVICE_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode';
const MS_TOKEN_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token';
// Turbo FPS stack: rendering, chunk pipeline, lighting, memory and launch-time optimizations.
// Modrinth slugs; mods without a build for the selected Minecraft version are skipped automatically.
const FPS_PACK = [
  'sodium', 'immediatelyfast', 'lithium', 'ferrite-core', 'sodium-extra',
  'entityculling', 'moreculling', 'ebe', 'badoptimizations',
  'c2me-fabric', 'scalablelux', 'noisium', 'modernfix', 'memoryleakfix', 'krypton'
];
const FPS_PACK_VERSION = 2;
// Low-end G1GC profile: Aikar-style flags retuned for 1-2 GB heaps and 2-4 thread CPUs.
const AIKAR_FLAGS = [
  '-XX:+UseG1GC',
  '-XX:+ParallelRefProcEnabled',
  '-XX:MaxGCPauseMillis=50',
  '-XX:+UnlockExperimentalVMOptions',
  '-XX:+DisableExplicitGC',
  '-XX:G1NewSizePercent=20',
  '-XX:G1MaxNewSizePercent=40',
  '-XX:G1ReservePercent=15',
  '-XX:G1HeapWastePercent=5',
  '-XX:G1MixedGCCountTarget=4',
  '-XX:InitiatingHeapOccupancyPercent=20',
  '-XX:G1MixedGCLiveThresholdPercent=90',
  '-XX:G1RSetUpdatingPauseTimePercent=5',
  '-XX:SurvivorRatio=32',
  '-XX:+PerfDisableSharedMem',
  '-XX:MaxTenuringThreshold=1',
  '-XX:+UseStringDeduplication',
  '-Djdk.nio.maxCachedBufferSize=262144'
];
// Low-end preset launches windowed at 720p: 1280x720 is 44% of the pixels of 1080p fullscreen,
// which is the single biggest FPS lever on integrated GPUs. F11 still toggles fullscreen in-game.
const LOWEND_WINDOW = { width: 1280, height: 720 };
// options.txt entries applied whenever the low-end preset is ON (before every launch).
const LOWEND_OPTIONS = [
  ['renderDistance', '6'], ['simulationDistance', '5'], ['maxFps', '260'], ['enableVsync', 'false'],
  ['particles', '2'], ['entityShadows', 'false'], ['biomeBlendRadius', '0'], ['mipmapLevels', '0'],
  ['ao', 'false'], ['entityDistanceScaling', '0.5'], ['renderClouds', '"false"'], ['cloudRange', '2'],
  ['syncChunkWrites', 'false'], ['fullscreen', 'false'], ['exclusiveFullscreen', 'false'],
  ['vignette', 'false'], ['graphicsMode', '0'], ['graphicsPreset', '"fast"'],
  ['cutoutLeaves', 'false'], ['improvedTransparency', 'false'],
  ['chunkSectionFadeInTime', '0.0'], ['prioritizeChunkUpdates', '0'],
  ['maxAnisotropyBit', '1'], ['textureFiltering', '0'],
  ['menuBackgroundBlurriness', '0'], ['weatherRadius', '3'],
  ['inactivityFpsLimit', '"minimized"'], ['autosaveIndicator', 'false']
];
const TYPE_LABELS = { release: 'RELEASE', snapshot: 'SNAPSHOT', old_beta: 'OLD BETA', old_alpha: 'OLD ALPHA' };
const FILTER_LABELS = { all: 'ALL', release: 'RELEASES', snapshot: 'SNAPSHOTS', old: 'OLD VERSIONS' };

function typeLabel(t) { return TYPE_LABELS[t] || String(t || 'UNKNOWN').toUpperCase(); }

function center(text, cols) {
  let s = U.cleanAscii(text).slice(0, cols);
  const pad = Math.max(0, cols - s.length);
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + s + ' '.repeat(pad - left);
}

function offlineUuid(name) {
  const h = crypto.createHash('md5').update('OfflinePlayer:' + name).digest('hex').split('');
  h[12] = '3';
  h[16] = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  const s = h.join('');
  return s.slice(0, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16) + '-' + s.slice(16, 20) + '-' + s.slice(20);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

class Engine {
  constructor(opts) {
    opts = opts || {};
    this.opts = opts;
    this.appDataDir = opts.appDataDir || process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
    this.totalMem = opts.totalMem || require('os').totalmem();
    // RyZone Launcher keeps its data in %APPDATA%\RyZoneLauncher. A folder from the old
    // AY Launcher name is adopted (moved) once so existing accounts/settings are kept.
    this.legacyRootDir = path.join(this.appDataDir, 'AYLauncher');
    this.rootDir = adoptDir(this.appDataDir, 'AYLauncher', 'RyZoneLauncher');
    this.sendState = opts.sendState || function () {};
    this.openExternal = opts.openExternal || function () {};
    this.openFolderCb = opts.openFolder || function () {};

    this.rev = 0;
    this.emitTimer = null;
    this.busy = false;
    this.task = '';
    this.statusText = 'Starting...';
    this.progress = null;
    this.logs = [];
    this.accMsg = '';
    this.modMsg = '';
    this.launchState = 'idle';
    this.gameProc = null;
    this.manifest = null;
    this.fabricMetaChecked = {};
    this.ver = { filter: 'all', query: '', page: 0 };
    this.modState = { version: null, query: '', hits: [], title: '', msg: '' };
    this.packState = { version: null, query: '', hits: [], title: '', msg: '', mode: 'browse' };
    this.packMsg = '';
    this.currentScreen = 'home';
    this.login = { state: 'idle', code: '', url: 'https://www.microsoft.com/link', msg: '' };
    this.msPoll = null;
    this.initPromise = null;
    this.versionCache = {};
    this.tmpDir = path.join(this.rootDir, 'tmp');
    this.appearanceDir = path.join(this.rootDir, 'appearance');
    this.appearanceMsg = '';
    this.appearanceRev = 0;
    this.skinsDir = path.join(this.rootDir, 'skins');
    this.skinRev = 0;
    this.skinMsg = '';
    this.fxSeq = 0;
    this.lastFx = null;
    this.busyItemId = '';
    this.updateInfo = { checked: false, available: false, version: '', url: UPDATE_FALLBACK_URL, downloadUrl: '', notes: '', dismissed: false };
  }

  // ---------------------------------------------------------------- persistence

  defaultConfig() {
    const gb = this.totalMem / (1024 * 1024 * 1024);
    let ram = Math.round((gb * 1024) * 0.25 / 256) * 256;
    if (gb < 5.5) ram = 1024;
    ram = Math.max(1024, Math.min(2048, ram));
    return {
      accounts: [],
      selectedAccount: -1,
      version: { id: '', type: '' },
      ramMb: ram,
      lowEndPreset: true,
      modsOwnerVersion: '',
      fpsPackDone: [],
      fpsPackVersion: FPS_PACK_VERSION,
      perfUpgraded: false,
      versionMeta: {},
      theme: 'red',
      bgStrength: 30,
      customIconIco: '',
      skin: { id: 'ryzone-pro', source: 'builtin', name: 'RyZone Pro', file: 'ryzone-pro.png', variant: 'classic' },
      customSkins: [],
      vipCapeUnlocked: false,
      vipCapeEquipped: false
    };
  }

  loadConfig() {
    U.ensureDir(this.rootDir);
    let cfg = {};
    try { cfg = JSON.parse(fs.readFileSync(path.join(this.rootDir, 'config.json'), 'utf8')); } catch (e) { cfg = {}; }
    // Only an existing config written by an older launcher version counts as legacy;
    // a brand-new config uses defaultConfig() as-is.
    const hasCfg = !!(cfg && typeof cfg === 'object' && Object.keys(cfg).length);
    const legacy = hasCfg && typeof cfg.fpsPackVersion !== 'number';
    const def = this.defaultConfig();
    const out = Object.assign(def, cfg && typeof cfg === 'object' ? cfg : {});
    if (!Array.isArray(out.accounts)) out.accounts = [];
    if (!Array.isArray(out.fpsPackDone)) out.fpsPackDone = [];
    if (!out.version || typeof out.version !== 'object') out.version = { id: '', type: '' };
    if (!out.versionMeta || typeof out.versionMeta !== 'object') out.versionMeta = {};
    if (typeof out.ramMb !== 'number' || !isFinite(out.ramMb)) out.ramMb = def.ramMb;
    out.ramMb = Math.max(512, Math.min(this.maxRamMb(), Math.round(out.ramMb / 256) * 256));
    if (typeof out.fpsPackVersion !== 'number' || !isFinite(out.fpsPackVersion)) out.fpsPackVersion = 0;
    if (!isValidTheme(out.theme)) out.theme = 'red';
    if (typeof out.bgStrength !== 'number' || !isFinite(out.bgStrength)) out.bgStrength = 30;
    out.bgStrength = Math.max(10, Math.min(60, Math.round(out.bgStrength / 5) * 5));
    if (typeof out.customIconIco !== 'string') out.customIconIco = '';
    if (!Array.isArray(out.customSkins)) out.customSkins = [];
    if (!out.skin || typeof out.skin !== 'object' || !out.skin.id) {
      out.skin = { id: 'ryzone-pro', source: 'builtin', name: 'RyZone Pro', file: 'ryzone-pro.png', variant: 'classic' };
    }
    if (out.skin.variant !== 'slim') out.skin.variant = 'classic';
    if (legacy) {
      // Config from before the Turbo FPS profile: remember which pack generation it had.
      out.fpsPackVersion = (Array.isArray(out.fpsPackDone) && out.fpsPackDone.length) ? 1 : 0;
      // One-time memory retune: a 4 GB heap swaps on 8 GB laptops once the OS and launcher are running.
      const gb = this.totalMem / (1024 * 1024 * 1024);
      if (gb <= 9 && out.ramMb > 2048) out.ramMb = 2048;
      out.perfUpgraded = true;
    }
    if (typeof out.selectedAccount !== 'number' || out.selectedAccount >= out.accounts.length) out.selectedAccount = out.accounts.length ? 0 : -1;
    this.config = out;
    this.versionCache = out.versionMeta || {};
    this.gameDir = opts_gameDir(this);
  }

  // Writes the low-end video profile into options.txt (creates a minimal file on first launch).
  // Runs before every launch while the preset is ON so in-game resets cannot silently undo it.
  applyLowEndOptions() {
    const file = path.join(this.gameDir, 'options.txt');
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { text = ''; }
    const lines = text ? text.split(/\r?\n/) : [];
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    let changes = 0;
    for (const pair of LOWEND_OPTIONS) {
      const key = pair[0], val = pair[1];
      const idx = lines.findIndex(l => l.startsWith(key + ':'));
      if (idx >= 0) {
        if (lines[idx] !== key + ':' + val) { lines[idx] = key + ':' + val; changes++; }
      } else {
        lines.push(key + ':' + val);
        changes++;
      }
    }
    if (changes) {
      try {
        U.ensureDir(this.gameDir);
        fs.writeFileSync(file, lines.join('\n') + '\n');
      } catch (e) {
        this.log('Could not write options.txt: ' + e.message);
        return 0;
      }
    }
    return changes;
  }

  // Tunes existing performance mod configs (Sodium, Sodium Extra, MoreCulling, EntityCulling,
  // ImmediatelyFast) whenever the low-end preset is ON. Fixes disabled culling flags, sets
  // chunk builder threads sensibly for low-core CPUs, and never fails on missing/unknown files.
  applyLowEndModConfigs() {
    const cfgDir = path.join(this.gameDir, 'config');
    if (!fs.existsSync(cfgDir)) return 0;
    const os = require('os');
    const logicalCpus = Math.max(1, (os.cpus && os.cpus().length) || 2);
    const chunkThreads = Math.max(1, Math.min(4, Math.floor(logicalCpus / 2)));
    let changes = 0;

    const patchJson = (filename, patchFn) => {
      const fp = path.join(cfgDir, filename);
      if (!fs.existsSync(fp)) return;
      let obj;
      try { obj = JSON.parse(fs.readFileSync(fp, 'utf8')); } catch (e) { return; }
      if (!obj || typeof obj !== 'object') return;
      const n = patchFn(obj);
      if (n > 0) {
        try {
          fs.writeFileSync(fp, JSON.stringify(obj, null, 2) + '\n');
          changes += n;
        } catch (e) {
          this.log('Could not write ' + filename + ': ' + e.message);
        }
      }
    };

    const setPath = (obj, keys, val) => {
      let cur = obj;
      for (let i = 0; i < keys.length - 1; i++) {
        if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
        cur = cur[keys[i]];
      }
      const k = keys[keys.length - 1];
      if (cur[k] !== val) { cur[k] = val; return 1; }
      return 0;
    };

    const setExistingPath = (obj, keys, val) => {
      let cur = obj;
      for (let i = 0; i < keys.length - 1; i++) {
        if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') return 0;
        cur = cur[keys[i]];
      }
      const k = keys[keys.length - 1];
      if (!Object.prototype.hasOwnProperty.call(cur, k)) return 0;
      if (cur[k] !== val) { cur[k] = val; return 1; }
      return 0;
    };

    // Sodium: force all core culling + deferred chunk building + optimal builder thread count
    patchJson('sodium-options.json', (o) => {
      let n = 0;
      n += setPath(o, ['performance', 'use_block_face_culling'], true);
      n += setPath(o, ['performance', 'use_entity_culling'], true);
      n += setPath(o, ['performance', 'use_fog_occlusion'], true);
      n += setPath(o, ['performance', 'animate_only_visible_textures'], true);
      n += setPath(o, ['performance', 'use_no_error_g_l_context'], true);
      n += setPath(o, ['performance', 'chunk_build_defer_mode'], 'ALWAYS');
      n += setPath(o, ['performance', 'chunk_builder_threads'], chunkThreads);
      n += setPath(o, ['quality', 'hidden_fluid_culling'], true);
      n += setPath(o, ['quality', 'improved_fluid_shaping'], false);
      n += setPath(o, ['advanced', 'enable_memory_tracing'], false);
      return n;
    });

    // Sodium Extra: trim high-cost extra animations/particles/effects when keys exist
    patchJson('sodium-extra-options.json', (o) => {
      let n = 0;
      n += setExistingPath(o, ['animation_settings', 'animation'], false);
      n += setExistingPath(o, ['particle_settings', 'rain_splash'], false);
      n += setExistingPath(o, ['render_settings', 'limit_beacon_beam_height'], true);
      n += setExistingPath(o, ['extra_settings', 'panini_projection'], false);
      n += setExistingPath(o, ['extra_settings', 'steady_debug_hud'], true);
      return n;
    });

    // EntityCulling: match tracing distance to low-end render distance (6 chunks = 96 blocks)
    patchJson('entityculling.json', (o) => {
      let n = 0;
      n += setExistingPath(o, ['tickCulling'], true);
      n += setExistingPath(o, ['skipEntityCulling'], false);
      n += setExistingPath(o, ['skipBlockEntityCulling'], false);
      n += setExistingPath(o, ['blockEntityFrustumCulling'], true);
      if (Object.prototype.hasOwnProperty.call(o, 'tracingDistance') && typeof o.tracingDistance === 'number' && o.tracingDistance > 64) {
        o.tracingDistance = 64; n++;
      }
      return n;
    });

    // ImmediatelyFast: ensure batching and framebuffer optimizations stay enabled
    patchJson('immediatelyfast.json', (o) => {
      let n = 0;
      for (const k of [
        'enhanced_batching', 'font_atlas_resizing', 'map_atlas_generation',
        'skip_text_translucency_sorting', 'fast_text_lookup',
        'avoid_redundant_framebuffer_switching', 'batch_animated_item_updates',
        'fast_gui_layer_lookup'
      ]) n += setExistingPath(o, [k], true);
      return n;
    });

    // MoreCulling (TOML): aggressive leaf/entity/gateway culling
    const mcPath = path.join(cfgDir, 'moreculling.toml');
    if (fs.existsSync(mcPath)) {
      try {
        let text = fs.readFileSync(mcPath, 'utf8');
        const orig = text;
        const pairs = [
          ['leavesCullingMode', '"FAST"'],
          ['endGatewayCulling', 'true'],
          ['includeMangroveRoots', 'true'],
          ['rainCulling', 'true'],
          ['signTextCulling', 'true'],
          ['paintingCulling', 'true'],
          ['useBlockStateCulling', 'true'],
          ['useItemFrameLOD', 'true']
        ];
        for (const [k, v] of pairs) {
          const re = new RegExp('^(' + k + '\\s*=\\s*)(.+)$', 'm');
          if (re.test(text)) {
            const next = text.replace(re, '$1' + v);
            if (next !== text) { text = next; changes++; }
          }
        }
        if (text !== orig) fs.writeFileSync(mcPath, text);
      } catch (e) {
        this.log('Could not write moreculling.toml: ' + e.message);
      }
    }

    return changes;
  }

  saveConfig() {
    try {
      U.ensureDir(this.rootDir);
      this.config.versionMeta = this.versionCache;
      fs.writeFileSync(path.join(this.rootDir, 'config.json'), JSON.stringify(this.config, null, 2));
    } catch (e) { this.log('Could not save config: ' + e.message); }
  }

  maxRamMb() {
    const gb = this.totalMem / (1024 * 1024 * 1024);
    const max = Math.floor((gb * 1024) * 0.6 / 256) * 256;
    return Math.max(1024, Math.min(8192, max));
  }

  cacheGet(key) { return this.versionCache[key]; }
  cacheSet(key, value) { this.versionCache[key] = value; this.saveConfig(); }

  // ---------------------------------------------------------------- logging / state

  log(msg) {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    const line = '[' + hh + ':' + mm + ':' + ss + '] ' + U.cleanAscii(msg, 320);
    this.logs.push(line);
    if (this.logs.length > 400) this.logs.splice(0, this.logs.length - 400);
    try { console.log('[RyZone] ' + line); } catch (e) { /* ignore */ }
    this.scheduleEmit();
  }

  setStatus(text, progress) {
    this.statusText = String(text == null ? '' : text);
    this.progress = (progress == null || !isFinite(progress)) ? null : Math.max(0, Math.min(100, progress));
    this.scheduleEmit();
  }

  scheduleEmit() {
    if (this.emitTimer) return;
    const self = this;
    this.emitTimer = setTimeout(function () { self.emitTimer = null; self.emit(); }, 70);
    if (this.emitTimer.unref) this.emitTimer.unref();
  }

  emit() {
    if (this.emitTimer) { clearTimeout(this.emitTimer); this.emitTimer = null; }
    this.rev++;
    const view = this.computeView();
    try { this.sendState(view); } catch (e) { /* ignore */ }
    return view;
  }

  currentAccount() {
    const i = this.config.selectedAccount;
    if (i == null || i < 0 || i >= this.config.accounts.length) return null;
    return this.config.accounts[i];
  }

  countInstalledMods(versionId) {
    const dir = this.modsDirFor(versionId);
    try { return fs.readdirSync(dir).filter(f => /\.jar$/i.test(f)).length; } catch (e) { return 0; }
  }

  modsDirFor(versionId) {
    if (versionId && versionId === this.config.modsOwnerVersion) return path.join(this.gameDir, 'mods');
    return path.join(this.gameDir, 'mods-by-version', versionId || '_none');
  }

  javaMajorFor(versionId) {
    const meta = this.versionCache['java:' + versionId];
    return typeof meta === 'number' ? meta : null;
  }

  computeView() {
    const v = {};
    const cfg = this.config;
    const mcV = cfg.version.id || '';
    v.rev = String(this.rev);
    v.screen = this.currentScreen || 'home';
    const theme = themeById(cfg.theme || 'red');
    v.theme = theme.id;
    v.themeName = U.cleanAscii(theme.name + ' THEME', 40).toUpperCase();
    v.bgStrength = String(typeof cfg.bgStrength === 'number' ? cfg.bgStrength : 30);
    v.hasBg = U.exists(this.bgFile()) ? '1' : '0';
    v.hasIcon = U.exists(this.iconPngFile()) ? '1' : '0';
    v.appearanceMsg = U.cleanAscii(this.appearanceMsg || '', 96).toUpperCase();
    v.appearanceRev = String(this.appearanceRev);
    const sk = cfg.skin || {};
    v.skinId = String(sk.id || 'ryzone-pro');
    v.skinName = U.cleanAscii(sk.name || 'RyZone Pro', 32);
    v.skinVariant = sk.variant === 'slim' ? 'slim' : 'classic';
    v.skinSource = sk.source === 'custom' ? 'custom' : 'builtin';
    v.skinRev = String(this.skinRev);
    v.skinMsg = U.cleanAscii(this.skinMsg || '', 96);
    v.vipCapeUnlocked = cfg.vipCapeUnlocked ? '1' : '0';
    v.vipCapeEquipped = cfg.vipCapeEquipped ? '1' : '0';
    v.busy = this.busy ? '1' : '0';
    v.status = U.cleanAscii(this.statusText, 48).toUpperCase();
    v.progress = this.progress == null ? '0' : String(Math.round(this.progress));
    v.progressShow = this.progress == null ? '0' : '1';
    const playState = this.launchState === 'running' ? 'running' : (this.busy ? 'busy' : 'idle');
    v.playState = playState;
    v.playLabel = center(playState === 'running' ? 'RUNNING' : (playState === 'busy' ? (this.task === 'launch' ? 'LAUNCHING' : 'WORKING') : 'PLAY'), 10);
    if (this.launchState === 'running') v.playHint = 'MINECRAFT IS RUNNING - LAUNCHER MINIMIZED TO SAVE RESOURCES';
    else if (this.busy) v.playHint = 'WORKING - PLEASE WAIT...';
    else if (/^error/i.test(this.statusText)) v.playHint = 'SOMETHING WENT WRONG - CHECK THE CONSOLE';
    else v.playHint = cfg.lowEndPreset ? 'TURBO PRESET ON - 720P, RENDER 6, CULLING + FPS' : 'READY - PRESS PLAY TO LAUNCH';

    const acc = this.currentAccount();
    v.accountName = acc ? U.cleanAscii(acc.name, 16).toUpperCase() : 'NO ACCOUNT';
    v.accountType = acc ? (acc.type === 'ms' ? 'MICROSOFT ACCOUNT' : 'OFFLINE ACCOUNT') : 'ADD ONE IN ACCOUNTS';

    v.selVersion = U.cleanAscii(mcV, 40);
    v.mcVersion = U.cleanAscii(mcV || '------', 14).toUpperCase();
    v.mcTypeText = mcV ? (typeLabel(cfg.version.type) + (this.launchState === 'running' ? ' - RUNNING' : '')) : 'NO VERSION SELECTED';

    const installed = this.countInstalledMods(mcV);
    v.modeInfo = installed > 0 ? ('FABRIC + ' + installed + ' MOD' + (installed === 1 ? '' : 'S')) : 'VANILLA';
    v.ramInfo = cfg.ramMb + ' MB';
    v.presetText = cfg.lowEndPreset ? 'ON' : 'OFF';
    v.presetHome = 'LOW-END PRESET ' + (cfg.lowEndPreset ? 'ON' : 'OFF');
    v.perfSub = U.cleanAscii(v.ramInfo + '  PRESET ' + (cfg.lowEndPreset ? 'ON' : 'OFF'), 26);
    v.statusCol = this.busy ? '2' : (/^error/i.test(this.statusText) ? '5' : '3');

    // Java info cards
    const major = this.javaMajorFor(mcV);
    const rt = this.loadRuntimes();
    const entry = major ? rt.entries[major] : null;
    const hasJava = !!(entry && U.exists(entry.javaExe));
    if (major) {
      v.javaHomeVal = hasJava ? ('JAVA ' + major + ' READY') : ('JAVA ' + major + ' AUTO');
      v.javaHomeSub = hasJava ? 'RUNTIME INSTALLED' : 'DOWNLOAD ON FIRST PLAY';
      v.javaSettings = hasJava
        ? ('JAVA ' + major + ' - READY AT ' + entry.javaExe)
        : ('JAVA ' + major + ' - WILL BE DOWNLOADED AUTOMATICALLY THE FIRST TIME YOU PLAY');
    } else {
      v.javaHomeVal = 'JAVA AUTO';
      v.javaHomeSub = 'DETECTED ON PLAY';
      v.javaSettings = 'JAVA RUNTIME - DETECTED AUTOMATICALLY WHEN YOU PRESS PLAY';
    }
    v.javaHomeVal = U.cleanAscii(v.javaHomeVal, 16);
    v.javaHomeSub = U.cleanAscii(v.javaHomeSub, 26);
    v.javaSettings = U.cleanAscii(v.javaSettings, 200).toUpperCase();
    const jl = U.wrapText(v.javaSettings, 46, 3);
    for (let i = 0; i < 3; i++) v['javaLine' + (i + 1)] = U.cleanAscii(jl[i] || '', 46);
    v.gameDirShort = U.cleanAscii(this.rootDir, 200).toUpperCase();
    const gl = U.wrapText(v.gameDirShort, 46, 2);
    for (let i = 0; i < 2; i++) v['gameDirLine' + (i + 1)] = U.cleanAscii(gl[i] || '', 46);

    // Versions screen
    const filtered = this.filteredVersions();
    const pages = Math.max(1, Math.ceil(filtered.length / 7));
    if (this.ver.page > pages - 1) this.ver.page = pages - 1;
    if (this.ver.page < 0) this.ver.page = 0;
    if (!this.manifest) {
      v.verInfo = 'VERSION LIST UNAVAILABLE - CHECK YOUR INTERNET CONNECTION';
    } else {
      const prefix = this.ver.query ? ('SEARCH "' + this.ver.query.toUpperCase() + '" - ') : ('FILTER: ' + FILTER_LABELS[this.ver.filter] + ' - ');
      v.verInfo = U.cleanAscii(prefix + filtered.length + ' VERSIONS - PAGE ' + (this.ver.page + 1) + '/' + pages, 84);
    }
    v.verInfo = U.cleanAscii(v.verInfo, 84).toUpperCase();
    for (let i = 0; i < 7; i++) {
      const item = filtered[this.ver.page * 7 + i];
      if (item) {
        v['verId' + (i + 1)] = item.id;
        v['verRow' + (i + 1)] = U.cleanAscii(U.cleanAscii(item.id, 20).padEnd(20) + ' ' + typeLabel(item.type).padEnd(10) + ' ' + String(item.releaseTime || '').slice(0, 10), 46);
      } else {
        v['verId' + (i + 1)] = '';
        v['verRow' + (i + 1)] = '';
      }
    }

    // Mods screen (send up to 25 items for scrollable DOM overlay + keep 1..5 for compatibility)
    const loader = this.cacheGet('fabric:' + mcV);
    const fabText = loader === undefined ? 'FABRIC: CHECKING' : (loader ? 'FABRIC READY' : 'FABRIC NOT AVAILABLE');
    v.modsInfo = U.cleanAscii((mcV || '------') + ' - ' + fabText + ' - ' + installed + ' MOD' + (installed === 1 ? '' : 'S') + ' INSTALLED', 88).toUpperCase();
    v.modsTitle = U.cleanAscii(this.modState.title || 'PRESS SEARCH MODS OR INSTALL THE FPS PACK', 66).toUpperCase();
    v.modMsg = U.cleanAscii(this.modMsg || this.modState.msg || '', 88).toUpperCase();
    const allModHits = (this.modState.hits || []).slice(0, LIST_LIMIT);
    v.modItems = allModHits.map(h => ({
      id: h.project_id || '',
      title: U.cleanAscii(h.title || h.slug || '', 54),
      downloads: U.formatCount(h.downloads),
      author: U.cleanAscii(h.author || 'unknown', 26),
      desc: U.cleanAscii(h.description || '', 110),
      icon: h.icon_url || '',
      installed: this.isModInstalled(h.project_id, mcV)
    }));
    const hits = allModHits.slice(0, 5);
    for (let i = 0; i < 5; i++) {
      const h = hits[i];
      if (h) {
        v['modId' + (i + 1)] = h.project_id || '';
        v['modName' + (i + 1)] = U.cleanAscii(h.title || h.slug || '', 46).toUpperCase();
        v['modMeta' + (i + 1)] = U.cleanAscii(U.formatCount(h.downloads) + ' DOWNLOADS - ' + (h.author || 'unknown') + ' - ' + (h.description || ''), 68).toUpperCase();
        v['modIcon' + (i + 1)] = h.icon_url || '';
      } else {
        v['modId' + (i + 1)] = '';
        v['modName' + (i + 1)] = '';
        v['modMeta' + (i + 1)] = '';
        v['modIcon' + (i + 1)] = '';
      }
    }

    // Resource packs screen (all installed packs or up to 25 browse results for scrollable overlay)
    const packMode = this.packState.mode === 'installed' ? 'installed' : 'browse';
    const installedPacks = this.listInstalledPacks();
    const installedPackIds = {};
    for (const p of installedPacks) { if (p.projectId) installedPackIds[p.projectId] = true; }
    let allPackRows;
    let packTitle;
    let packMsg = this.packMsg || '';
    if (packMode === 'installed') {
      allPackRows = installedPacks.map(p => ({
        id: p.filename,
        title: U.cleanAscii(p.title || p.filename, 54),
        downloads: '',
        author: '',
        desc: U.cleanAscii(p.filename + (p.versionNumber ? (' · v' + p.versionNumber) : ' · Installed'), 110),
        icon: p.iconUrl || '',
        btn: 'REMOVE',
        installed: true
      }));
      packTitle = 'INSTALLED RESOURCE PACKS - ' + installedPacks.length + ' IN RESOURCEPACKS';
      if (!allPackRows.length && !packMsg) packMsg = 'NO RESOURCE PACKS INSTALLED YET - USE SEARCH PACKS OR TOP PACKS';
    } else {
      allPackRows = (this.packState.hits || []).slice(0, LIST_LIMIT).map(h => ({
        id: h.project_id || '',
        title: U.cleanAscii(h.title || h.slug || '', 54),
        downloads: U.formatCount(h.downloads),
        author: U.cleanAscii(h.author || 'unknown', 26),
        desc: U.cleanAscii(h.description || '', 110),
        icon: h.icon_url || '',
        btn: '+ ADD',
        installed: !!(h.project_id && installedPackIds[h.project_id])
      }));
      packTitle = this.packState.title || 'PRESS SEARCH PACKS OR TOP PACKS';
    }
    const packRows = allPackRows.slice(0, 5).map(r => ({
      id: r.id,
      name: U.cleanAscii(r.title, 46).toUpperCase(),
      meta: U.cleanAscii(r.downloads ? (r.downloads + ' DOWNLOADS - ' + r.author + ' - ' + r.desc) : r.desc, 68).toUpperCase(),
      icon: r.icon,
      btn: r.btn
    }));
    v.packItems = allPackRows;
    v.appVersion = APP_VERSION;
    v.busyItemId = this.busyItemId || '';
    v.fxEvent = this.lastFx;
    v.updateAvailable = (this.updateInfo.available && !this.updateInfo.dismissed) ? '1' : '0';
    v.updateVersion = this.updateInfo.version || '';
    v.updateUrl = this.updateInfo.url || UPDATE_FALLBACK_URL;
    v.updateDownloadUrl = this.updateInfo.downloadUrl || '';
    v.updateNotes = U.cleanAscii(this.updateInfo.notes || '', 160);
    const enabledPacks = this.enabledPackCount();
    v.packsInfo = U.cleanAscii((mcV || '------') + ' - ' + installedPacks.length + ' PACK' + (installedPacks.length === 1 ? '' : 'S') + ' INSTALLED - ' + enabledPacks + ' ENABLED IN GAME', 88).toUpperCase();
    v.packsTitle = U.cleanAscii(packTitle, 66).toUpperCase();
    v.packMsg = U.cleanAscii(packMsg, 88).toUpperCase();
    v.packMode = packMode;
    for (let i = 0; i < 5; i++) {
      const r = packRows[i];
      const n = i + 1;
      v['packId' + n] = r ? r.id : '';
      v['packName' + n] = r ? r.name : '';
      v['packMeta' + n] = r ? r.meta : '';
      v['packIcon' + n] = r ? r.icon : '';
      v['packBtn' + n] = r ? r.btn : '';
    }

    // Accounts screen
    v.accMsg = U.cleanAscii(this.accMsg || '', 84).toUpperCase();
    for (let i = 0; i < 5; i++) {
      const a = cfg.accounts[i];
      if (a) {
        v['accRow' + (i + 1)] = U.cleanAscii(a.name + ' (' + (a.type === 'ms' ? 'MICROSOFT' : 'OFFLINE') + ')', 44).toUpperCase();
        v['accSel' + (i + 1)] = i === cfg.selectedAccount ? 'SELECTED' : '';
      } else {
        v['accRow' + (i + 1)] = '';
        v['accSel' + (i + 1)] = '';
      }
    }

    // Login screen
    v.loginCode = this.login.code || '--------';
    v.loginUrl = U.cleanAscii(this.login.url || '', 42);
    v.loginState = this.login.state || 'idle';
    v.loginMsg = U.cleanAscii(this.login.msg || '', 88).toUpperCase();

    // Console screen
    const logLines = U.wrapText(this.logs.slice(-40).join('\n'), 86, 18);
    v.logText = logLines.join('\n');
    for (let i = 0; i < 18; i++) v['logLine' + (i + 1)] = U.cleanAscii(logLines[i] || '', 86);

    return v;
  }

  filteredVersions() {
    if (!this.manifest || !Array.isArray(this.manifest.versions)) return [];
    const q = (this.ver.query || '').toLowerCase();
    const f = this.ver.filter;
    return this.manifest.versions.filter(function (item) {
      if (f === 'release' && item.type !== 'release') return false;
      if (f === 'snapshot' && item.type !== 'snapshot') return false;
      if (f === 'old' && item.type !== 'old_beta' && item.type !== 'old_alpha') return false;
      if (q && item.id.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  // ---------------------------------------------------------------- runtimes cache

  loadRuntimes() {
    if (this._runtimes) return this._runtimes;
    let rt = { entries: {}, system: null };
    try { rt = JSON.parse(fs.readFileSync(path.join(this.rootDir, 'runtimes.json'), 'utf8')); } catch (e) { /* first run */ }
    if (!rt.entries) rt.entries = {};
    this._runtimes = rt;
    // After the one-time move from the old AYLauncher folder, cached Java paths still point
    // at the old location. Remap them so the installed runtime is reused instead of re-downloaded.
    if (this.migrateRuntimePaths(rt)) this.saveRuntimes(rt);
    return rt;
  }

  migrateRuntimePaths(rt) {
    const oldRoot = this.legacyRootDir;
    if (!oldRoot || oldRoot === this.rootDir) return false;
    const prefix = oldRoot.replace(/[\\/]+$/, '') + path.sep;
    let changed = false;
    const fix = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      for (const k of ['javaExe', 'javaCmd']) {
        const val = obj[k];
        if (typeof val !== 'string') continue;
        if (val.toLowerCase().indexOf(prefix.toLowerCase()) !== 0) continue;
        const next = path.join(this.rootDir, val.slice(prefix.length));
        if (U.exists(next)) { obj[k] = next; changed = true; }
      }
    };
    for (const e of Object.values(rt.entries || {})) fix(e);
    if (rt.system && typeof rt.system === 'object') {
      for (const e of Object.values(rt.system)) { if (Array.isArray(e)) e.forEach(fix); else fix(e); }
    }
    return changed;
  }

  saveRuntimes(rt) {
    this._runtimes = rt || this._runtimes;
    try { fs.writeFileSync(path.join(this.rootDir, 'runtimes.json'), JSON.stringify(this._runtimes, null, 2)); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- task helper

  async withBusy(task, label, fn) {
    if (this.busy) { this.log('Busy (' + this.task + '), ignoring ' + task); return false; }
    this.busy = true;
    this.task = task;
    this.setStatus(label, null);
    this.emit();
    try {
      await fn();
    } catch (e) {
      const msg = (e && e.message) ? e.message : String(e);
      this.log('ERROR: ' + msg);
      this.setStatus('Error: ' + msg, null);
    } finally {
      this.busy = false;
      this.task = '';
      this.emit();
    }
    return true;
  }

  // ---------------------------------------------------------------- init

  init() {
    if (!this.initPromise) this.initPromise = this._init();
    return this.initPromise;
  }

  async _init() {
    this.loadConfig();
    this.notifyAppearance();
    this.emit();
    if (this.config.perfUpgraded) {
      this.config.perfUpgraded = false;
      this.log('Config upgraded to Turbo FPS profile v' + FPS_PACK_VERSION + ' - RAM set to ' + this.config.ramMb + ' MB');
      this.saveConfig();
    }
    await this.withBusy('init', 'Loading version list...', async () => {
      await this.syncMods(this.config.version.id || '');
      try {
        await this.ensureManifest();
      } catch (e) {
        this.log('Version list unavailable: ' + e.message);
      }
      if (this.manifest) {
        const known = this.manifest.versions.find(v => v.id === this.config.version.id);
        if (!known) {
          const latest = this.manifest.latest || {};
          const pick = this.manifest.versions.find(v => v.id === latest.release) || this.manifest.versions[0];
          if (pick) this.config.version = { id: pick.id, type: pick.type };
        } else if (!this.config.version.type) {
          this.config.version.type = known.type;
        }
      }
      if (this.config.version.id) {
        if (!this.config.modsOwnerVersion) this.config.modsOwnerVersion = this.config.version.id;
        await this.syncMods(this.config.version.id).catch(e => this.log('Mods sync failed: ' + e.message));
        await this.learnVersion(this.config.version.id).catch(() => {});
      }
      this.saveConfig();
      this.setStatus(this.manifest ? 'Ready' : 'Offline - version list unavailable; press PLAY to retry', null);
      if (this.manifest) this.log('RyZone Launcher v' + APP_VERSION + ' ready. Selected version: ' + this.config.version.id + ' (' + this.config.ramMb + ' MB RAM)');
    });
    // Non-blocking background check for newer GitHub releases
    this.checkForUpdates().catch(() => {});
  }

  emitFx(kind, title, ok, iconUrl) {
    this.fxSeq++;
    this.lastFx = {
      seq: this.fxSeq,
      kind: String(kind || 'mod'),
      title: U.cleanAscii(title || '', 48),
      ok: !!ok,
      iconUrl: String(iconUrl || ''),
      ts: Date.now()
    };
    this.emit();
  }

  isModInstalled(projectId, mcVersion) {
    if (!projectId) return false;
    try {
      const dir = this.modsDirFor(mcVersion);
      const mf = this.readModsManifest(dir);
      return Object.values(mf.entries || {}).some(e => e && e.projectId === projectId);
    } catch (e) { return false; }
  }

  async checkForUpdates() {
    // Test hook for automated UI verification of the update popup
    const forced = process.env.RYZONE_TEST_UPDATE_VERSION;
    if (forced) {
      this.updateInfo = {
        checked: true,
        available: isNewerVersion(forced, APP_VERSION),
        version: forced,
        url: UPDATE_FALLBACK_URL,
        downloadUrl: UPDATE_FALLBACK_URL,
        notes: 'Scrollable 25-item lists, cool adding animations & sound effects!',
        dismissed: false
      };
      this.emit();
      return this.updateInfo;
    }
    if (process.env.RYZONE_NO_UPDATE_CHECK === '1') return this.updateInfo;
    try {
      const rel = await U.getJson(UPDATE_CHECK_URL, {
        headers: { 'User-Agent': 'RyZoneLauncher/' + APP_VERSION, 'Accept': 'application/vnd.github+json' },
        timeout: 12000
      });
      if (!rel || !rel.tag_name) return this.updateInfo;
      const latestVer = String(rel.tag_name).replace(/^v/i, '').trim();
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const zipAsset = assets.find(a => a && /\.zip$/i.test(a.name || '') && a.browser_download_url);
      const newer = isNewerVersion(latestVer, APP_VERSION);
      this.updateInfo = {
        checked: true,
        available: newer,
        version: latestVer,
        url: rel.html_url || UPDATE_FALLBACK_URL,
        downloadUrl: zipAsset ? zipAsset.browser_download_url : (rel.html_url || UPDATE_FALLBACK_URL),
        notes: String(rel.name || rel.body || '').replace(/[#*`]/g, '').split(/\r?\n/).find(l => l.trim()) || '',
        dismissed: false
      };
      if (newer) {
        this.log('Update available: v' + latestVer + ' (current v' + APP_VERSION + ')');
        this.emit();
      }
    } catch (e) { /* silent when offline or rate-limited */ }
    return this.updateInfo;
  }

  dismissUpdate() {
    this.updateInfo.dismissed = true;
    this.emit();
  }

  openUpdate() {
    const target = this.updateInfo.url || this.updateInfo.downloadUrl || UPDATE_FALLBACK_URL;
    if (/^https:\/\//.test(target)) {
      try { this.openExternal(target); } catch (e) { /* ignore */ }
    }
  }

  async ensureManifest() {
    const cacheFile = path.join(this.rootDir, 'manifest.json');
    try {
      const m = await U.getJson(MANIFEST_URL, { timeout: 25000 });
      if (!m || !Array.isArray(m.versions)) throw new Error('Bad version manifest');
      this.manifest = m;
      try { fs.writeFileSync(cacheFile, JSON.stringify(m)); } catch (e) { /* ignore */ }
      return;
    } catch (e) {
      try {
        const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        if (cached && Array.isArray(cached.versions)) {
          this.manifest = cached;
          this.log('Using cached version list (' + e.message + ')');
          return;
        }
      } catch (e2) { /* no cache */ }
      throw e;
    }
  }

  // ---------------------------------------------------------------- version learning

  async learnVersion(versionId) {
    if (!versionId) return;
    const file = path.join(this.gameDir, 'versions', versionId, versionId + '.json');
    let json = null;
    if (U.exists(file)) {
      try { json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { json = null; }
    }
    if (!json) {
      const entry = this.manifest && this.manifest.versions.find(v => v.id === versionId);
      if (!entry || !entry.url) return;
      json = await U.getJson(entry.url, { timeout: 25000 });
      U.ensureDir(path.dirname(file));
      fs.writeFileSync(file, JSON.stringify(json));
    }
    let major = (json.javaVersion && json.javaVersion.majorVersion) || null;
    if (!major) {
      // inherit parent (Fabric profile etc.); fall back to Java 8 for ancient versions
      if (json.inheritsFrom) {
        await this.learnVersion(json.inheritsFrom);
        major = this.javaMajorFor(json.inheritsFrom);
      } else {
        major = 8;
      }
    }
    if (major && this.javaMajorFor(versionId) !== major) {
      this.versionCache['java:' + versionId] = major;
      this.saveConfig();
      this.scheduleEmit();
    }
    return major;
  }

  // ---------------------------------------------------------------- mods bookkeeping

  async syncMods(versionId) {
    if (!versionId) return;
    const modsDir = path.join(this.gameDir, 'mods');
    const storeDir = path.join(this.gameDir, 'mods-by-version');
    let owner = this.config.modsOwnerVersion;
    if (!owner) {
      owner = versionId;
      this.config.modsOwnerVersion = owner;
    }
    if (owner === versionId) {
      U.ensureDir(modsDir);
      return;
    }
    // move current mods out to their owner's store folder
    try {
      U.ensureDir(modsDir);
      const files = fs.readdirSync(modsDir);
      if (files.length) {
        const dest = path.join(storeDir, owner);
        U.ensureDir(dest);
        for (const f of files) {
          const src = path.join(modsDir, f);
          const dst = path.join(dest, f);
          try {
            if (fs.statSync(src).isFile()) {
              if (U.exists(dst)) fs.unlinkSync(dst);
              fs.renameSync(src, dst);
            }
          } catch (e) { this.log('Mods sync: could not move ' + f + ': ' + e.message); }
        }
        this.log('Stored mods for ' + owner);
      }
    } catch (e) { this.log('Mods sync (out) failed: ' + e.message); }
    // move new version's mods in
    try {
      U.ensureDir(modsDir);
      const srcDir = path.join(storeDir, versionId);
      if (U.exists(srcDir)) {
        const files = fs.readdirSync(srcDir);
        for (const f of files) {
          const src = path.join(srcDir, f);
          const dst = path.join(modsDir, f);
          try {
            if (fs.statSync(src).isFile()) {
              if (U.exists(dst)) fs.unlinkSync(dst);
              fs.renameSync(src, dst);
            }
          } catch (e) { this.log('Mods sync: could not restore ' + f + ': ' + e.message); }
        }
        if (files.length) this.log('Restored ' + files.length + ' mod files for ' + versionId);
      }
    } catch (e) { this.log('Mods sync (in) failed: ' + e.message); }
    this.config.modsOwnerVersion = versionId;
    this.saveConfig();
  }

  readModsManifest(dir) {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(dir, '.ay-mods.json'), 'utf8'));
      if (!m || typeof m !== 'object' || !m.entries) return { entries: {} };
      return m;
    } catch (e) { return { entries: {} }; }
  }

  writeModsManifest(dir, m) {
    try { U.ensureDir(dir); fs.writeFileSync(path.join(dir, '.ay-mods.json'), JSON.stringify(m, null, 1)); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- resource packs bookkeeping

  packsDir() {
    return path.join(this.gameDir, 'resourcepacks');
  }

  readPacksManifest() {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(this.packsDir(), '.rz-packs.json'), 'utf8'));
      if (!m || typeof m !== 'object' || !m.entries || typeof m.entries !== 'object') return { entries: {} };
      return m;
    } catch (e) { return { entries: {} }; }
  }

  writePacksManifest(m) {
    try { U.ensureDir(this.packsDir()); fs.writeFileSync(path.join(this.packsDir(), '.rz-packs.json'), JSON.stringify(m, null, 1)); } catch (e) { /* ignore */ }
  }

  // Installed packs = .zip files in resourcepacks (visible to Minecraft) joined with our
  // metadata manifest (title, project, icon). Packs dropped in manually still show up.
  listInstalledPacks() {
    const mf = this.readPacksManifest();
    let files = [];
    try { files = fs.readdirSync(this.packsDir()).filter(f => /\.zip$/i.test(f)); } catch (e) { files = []; }
    const out = [];
    for (const f of files) {
      const e = mf.entries[f] || {};
      out.push({
        filename: f,
        projectId: e.projectId || '',
        title: e.title || f.replace(/\.zip$/i, ''),
        versionNumber: e.versionNumber || '',
        iconUrl: e.iconUrl || ''
      });
    }
    out.sort((a, b) => String(a.title).toLowerCase().localeCompare(String(b.title).toLowerCase()));
    return out;
  }

  // Adds/removes a pack in options.txt so Minecraft has it enabled the first time the game loads.
  // Keeps every other options.txt line untouched.
  setResourcePackOption(filename, enabled) {
    const file = path.join(this.gameDir, 'options.txt');
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { text = ''; }
    const lines = text ? text.split(/\r?\n/) : [];
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    const entry = 'file/' + filename;
    const readArr = (key) => {
      const idx = lines.findIndex(l => l.startsWith(key));
      if (idx < 0) return { idx: -1, arr: [] };
      let arr = [];
      try { const p = JSON.parse(lines[idx].slice(key.length)); if (Array.isArray(p)) arr = p.map(String); } catch (e) { arr = []; }
      return { idx: idx, arr: arr };
    };
    const writeArr = (key, st, arr) => {
      const line = key + JSON.stringify(arr);
      if (st.idx >= 0) lines[st.idx] = line; else lines.push(line);
    };
    // enabled list: resourcePacks:["vanilla","file/name.zip"]
    const rp = readArr('resourcePacks:');
    let arr = rp.arr.slice();
    if (enabled) {
      if (arr.indexOf('vanilla') < 0) arr.unshift('vanilla');
      if (arr.indexOf(entry) < 0) arr.push(entry);
    } else {
      arr = arr.filter(x => x !== entry);
      if (!arr.some(x => x.indexOf('file/') === 0)) arr = arr.filter(x => x !== 'vanilla');
    }
    writeArr('resourcePacks:', rp, arr);
    // force-enable list: also accept packs that declare an older pack format
    const inc = readArr('incompatibleResourcePacks:');
    let incArr = inc.arr.slice();
    if (enabled) { if (incArr.indexOf(entry) < 0) incArr.push(entry); }
    else incArr = incArr.filter(x => x !== entry);
    writeArr('incompatibleResourcePacks:', inc, incArr);
    U.ensureDir(this.gameDir);
    fs.writeFileSync(file, lines.join('\n') + '\n');
    return arr;
  }

  enabledPackCount() {
    const file = path.join(this.gameDir, 'options.txt');
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { return 0; }
    const line = text.split(/\r?\n/).find(l => l.startsWith('resourcePacks:'));
    if (!line) return 0;
    try {
      const arr = JSON.parse(line.slice('resourcePacks:'.length));
      return Array.isArray(arr) ? arr.filter(x => String(x).indexOf('file/') === 0).length : 0;
    } catch (e) { return 0; }
  }

  // ---------------------------------------------------------------- Java

  async javaVersionOf(javaExe) {
    return new Promise(resolve => {
      execFile(javaExe, ['-version'], { timeout: 8000, windowsHide: true }, (err, stdout, stderr) => {
        const text = String(stdout || '') + '\n' + String(stderr || '');
        const m = text.match(/version "(\d+)(?:\.(\d+))?/);
        if (!m) return resolve(null);
        let major = parseInt(m[1], 10);
        if (major === 1) major = parseInt(m[2], 10);
        resolve({ major, full: m[0].replace('version "', '').replace('"', ''), is64: /64-Bit/i.test(text) });
      });
    });
  }

  async detectSystemJavas() {
    const fsx = require('fs');
    const candidates = [];
    const add = p => { if (p && candidates.indexOf(p) < 0) candidates.push(p); };
    if (process.env.JAVA_HOME) add(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'));
    const pathDirs = String(process.env.PATH || '').split(';');
    for (const d of pathDirs) { if (d) add(path.join(d.replace(/"/g, ''), 'java.exe')); }
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const globs = [
      [path.join(pf, 'Java'), '*', 'bin', 'java.exe'],
      [path.join(pf, 'Eclipse Adoptium'), '*', 'bin', 'java.exe'],
      [path.join(pf, 'Microsoft'), 'jdk-*', 'bin', 'java.exe'],
      [path.join(pf, 'Zulu'), '*', 'bin', 'java.exe'],
      [path.join(pf, 'BellSoft'), '*', 'bin', 'java.exe'],
      [path.join(pf, 'Amazon Corretto'), '*', 'bin', 'java.exe'],
      [path.join(pf, 'AdoptOpenJDK'), '*', 'bin', 'java.exe'],
      [path.join(pf, 'Android', 'Android Studio', 'jbr'), 'bin', 'java.exe'],
      [path.join(pf86, 'Common Files', 'Oracle', 'Java', 'java8path'), 'java.exe'],
      [path.join(pf, 'Common Files', 'Oracle', 'Java', 'java8path'), 'java.exe']
    ];
    for (const g of globs) {
      try {
        let dirs = [g[0]];
        for (let i = 1; i < g.length - 1; i++) {
          const next = [];
          for (const d of dirs) {
            if (g[i].indexOf('*') >= 0) {
              try { for (const e of fsx.readdirSync(d)) { if (e.toLowerCase().indexOf(g[i].replace('*', '').toLowerCase()) === 0) next.push(path.join(d, e)); } } catch (e) { /* ignore */ }
            } else next.push(path.join(d, g[i]));
          }
          dirs = next;
        }
        for (const d of dirs) add(path.join(d, g[g.length - 1]));
      } catch (e) { /* ignore */ }
    }
    const found = {};
    let checked = 0;
    for (const cand of candidates) {
      if (checked >= 16) break;
      if (!U.exists(cand)) continue;
      checked++;
      const info = await this.javaVersionOf(cand);
      if (!info || !info.major) continue;
      if (!info.is64) continue; // skip 32-bit JVMs; we download a 64-bit runtime instead
      if (!found[info.major]) {
        const javaw = path.join(path.dirname(cand), 'javaw.exe');
        found[info.major] = { javaExe: U.exists(javaw) ? javaw : cand, javaCmd: cand, version: String(info.full), major: info.major };
      }
    }
    return found;
  }

  async ensureJava(major) {
    const rt = this.loadRuntimes();
    const cached = rt.entries[major];
    if (cached && U.exists(cached.javaExe)) return cached;
    if (!rt.system) {
      rt.system = await this.detectSystemJavas();
      this.saveRuntimes(rt);
    }
    const sys = rt.system[major];
    if (sys && U.exists(sys.javaExe)) {
      rt.entries[major] = sys;
      this.saveRuntimes(rt);
      this.log('Using existing Java ' + major + ' (' + sys.javaExe + ')');
      return sys;
    }
    // Download Temurin JRE from Adoptium
    this.setStatus('Looking up Java ' + major + ' runtime...', null);
    const assets = await U.getJson(ADOPTIUM + '/assets/latest/' + major + '/hotspot?os=windows&architecture=x64&image_type=jre&vendor=eclipse', { timeout: 30000 });
    if (!Array.isArray(assets) || !assets.length || !assets[0].binary || !assets[0].binary.package) {
      throw new Error('No downloadable Java ' + major + ' runtime found');
    }
    const pkg = assets[0].binary.package;
    const dlDir = path.join(this.rootDir, 'runtimes', 'downloads');
    U.ensureDir(dlDir);
    const zipPath = path.join(dlDir, 'java' + major + '-' + (pkg.name || 'jre.zip'));
    let needDownload = true;
    if (U.exists(zipPath) && pkg.size && fs.statSync(zipPath).size === pkg.size) {
      needDownload = false;
      if (pkg.checksum) {
        const h = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
        if (h !== pkg.checksum) needDownload = true;
      }
    }
    if (needDownload) {
      this.log('Downloading Java ' + major + ' runtime (' + U.formatBytes(pkg.size || 0) + ')');
      const part = zipPath + '.part';
      try {
        if (U.exists(part)) fs.unlinkSync(part);
        await U.downloadTo(pkg.link, part, (rec, tot) => {
          const total = tot || pkg.size || 0;
          const pct = total ? (rec / total) * 100 : null;
          this.setStatus('Downloading Java ' + major + ' (' + U.formatBytes(rec) + (total ? ' / ' + U.formatBytes(total) : '') + ')', pct);
        });
        if (pkg.checksum) {
          const h = crypto.createHash('sha256').update(fs.readFileSync(part)).digest('hex');
          if (h !== pkg.checksum) throw new Error('Java download checksum mismatch');
        }
        if (U.exists(zipPath)) fs.unlinkSync(zipPath);
        fs.renameSync(part, zipPath);
      } catch (e) {
        try { if (U.exists(part)) fs.unlinkSync(part); } catch (e2) { /* ignore */ }
        throw new Error('Java ' + major + ' download failed: ' + e.message);
      }
    }
    this.setStatus('Installing Java ' + major + ' runtime...', null);
    const targetDir = path.join(this.rootDir, 'runtimes', 'temurin-' + major);
    const tmpDir = targetDir + '-tmp';
    U.rmrf(tmpDir);
    U.ensureDir(tmpDir);
    try {
      const zip = new AdmZip(zipPath);
      zip.extractAllTo(tmpDir, true);
      const entries = fs.readdirSync(tmpDir);
      let root = tmpDir;
      if (entries.length === 1 && fs.statSync(path.join(tmpDir, entries[0])).isDirectory()) root = path.join(tmpDir, entries[0]);
      const javaw = path.join(root, 'bin', 'javaw.exe');
      const javaExe = U.exists(javaw) ? javaw : path.join(root, 'bin', 'java.exe');
      if (!U.exists(javaExe)) throw new Error('Java archive did not contain bin/javaw.exe');
      U.rmrf(targetDir);
      try { fs.renameSync(root, targetDir); } catch (e) { fs.cpSync ? fs.cpSync(root, targetDir, { recursive: true }) : null; if (!U.exists(javaExe)) throw e; }
      U.rmrf(tmpDir);
      const finalExe = path.join(targetDir, 'bin', 'javaw.exe');
      rt.entries[major] = { javaExe: U.exists(finalExe) ? finalExe : path.join(targetDir, 'bin', 'java.exe'), version: String(major), major };
      this.saveRuntimes(rt);
      this.log('Java ' + major + ' runtime installed');
      return rt.entries[major];
    } catch (e) {
      U.rmrf(tmpDir);
      throw new Error('Could not install Java ' + major + ': ' + e.message);
    }
  }

  // ---------------------------------------------------------------- Fabric

  async fabricLoaderFor(mcVersion) {
    const key = 'fabric:' + mcVersion;
    const cached = this.cacheGet(key);
    if (cached !== undefined) return cached;
    let list;
    try {
      list = await U.getJson(FABRIC_META + '/versions/loader/' + encodeURIComponent(mcVersion), { timeout: 15000 });
    } catch (e) {
      if (e.isHttp && (e.status === 400 || e.status === 404)) list = [];
      else throw new Error('Fabric meta unreachable: ' + e.message);
    }
    let loader = null;
    if (Array.isArray(list) && list.length) {
      const stable = list.find(x => x && x.loader && x.loader.stable);
      loader = ((stable || list[0]).loader || {}).version || null;
    }
    this.cacheSet(key, loader);
    return loader;
  }

  async ensureFabric(mcVersion, loader) {
    if (!loader) loader = await this.fabricLoaderFor(mcVersion);
    if (!loader) throw new Error('Fabric is not available for ' + mcVersion);
    const profileId = 'fabric-loader-' + loader + '-' + mcVersion;
    const file = path.join(this.gameDir, 'versions', profileId, profileId + '.json');
    if (U.exists(file)) return profileId;
    this.setStatus('Setting up Fabric ' + loader + ' for ' + mcVersion + '...', null);
    const json = await U.getJson(FABRIC_META + '/versions/loader/' + encodeURIComponent(mcVersion) + '/' + encodeURIComponent(loader) + '/profile/json', { timeout: 30000 });
    json.id = profileId;
    U.ensureDir(path.dirname(file));
    fs.writeFileSync(file, JSON.stringify(json));
    this.log('Fabric loader ' + loader + ' ready for ' + mcVersion);
    return profileId;
  }

  // ---------------------------------------------------------------- version install

  async resolveVersion(versionId) {
    const file = path.join(this.gameDir, 'versions', versionId, versionId + '.json');
    if (!U.exists(file)) throw new Error('Version files missing for ' + versionId);
    const v = JSON.parse(fs.readFileSync(file, 'utf8'));
    v._jarId = versionId;
    if (v.inheritsFrom) {
      const parent = await this.resolveVersion(v.inheritsFrom);
      return MC.mergeVersions(parent, v);
    }
    return v;
  }

  async installVersion(merged, launchId) {
    const versionsDir = path.join(this.gameDir, 'versions');
    const librariesDir = path.join(this.gameDir, 'libraries');
    const assetsDir = path.join(this.gameDir, 'assets');
    const jarId = merged._jarId || launchId;

    const clientDl = merged.downloads && merged.downloads.client;
    if (!clientDl || !clientDl.url) throw new Error('Version manifest has no client download');
    const clientPath = path.join(versionsDir, jarId, jarId + '.jar');

    const tasks = [{ path: clientPath, url: clientDl.url, sha1: clientDl.sha1, size: clientDl.size }];
    const libraryPaths = [];
    const nativeJars = [];
    const nativeSeen = {};
    const libSeen = {};
    for (const lib of (merged.libraries || [])) {
      if (!MC.rulesAllow(lib.rules, {})) continue;
      const artifact = lib.downloads && lib.downloads.artifact;
      let relPath, url, sha1, size, hasArtifact = false;
      if (artifact && (artifact.url || artifact.path)) {
        relPath = artifact.path || MC.mavenPath(lib.name);
        url = artifact.url || (LIBRARIES_URL + relPath);
        sha1 = artifact.sha1; size = artifact.size;
        hasArtifact = true;
      } else if (lib.name) {
        relPath = MC.mavenPath(lib.name);
        let base = lib.url || LIBRARIES_URL;
        if (base.charAt(base.length - 1) !== '/') base += '/';
        url = /^https?:\/\//.test(relPath) ? relPath : base + relPath;
      } else continue;
      if (!/^https?:\/\//.test(url)) url = LIBRARIES_URL + relPath;
      if (libSeen[relPath]) continue;
      libSeen[relPath] = true;
      const abs = path.join(librariesDir, relPath);
      libraryPaths.push(abs);
      tasks.push({ path: abs, url: url, sha1: sha1, size: size });
      // Native classifier from "natives" map (pre-1.19 style manifests)
      if (lib.natives && lib.natives.windows) {
        const key = String(lib.natives.windows).replace('${arch}', '64');
        const c = lib.downloads && lib.downloads.classifiers && lib.downloads.classifiers[key];
        if (c && (c.url || c.path)) {
          const cRel = c.path || MC.mavenPath(lib.name + ':' + key);
          const cAbs = path.join(librariesDir, cRel);
          if (!libSeen[cRel]) {
            libSeen[cRel] = true;
            tasks.push({ path: cAbs, url: c.url || (LIBRARIES_URL + cRel), sha1: c.sha1, size: c.size });
          }
          if (!nativeSeen[cAbs]) {
            nativeSeen[cAbs] = true;
            nativeJars.push({ path: cAbs, excludes: (lib.extract && lib.extract.exclude) || [] });
          }
        }
      }
      // Modern natives libraries (1.19+): "org.lwjgl:lwjgl:3.3.3:natives-windows"
      if (hasArtifact && /:natives-windows(:|-|$)/.test(lib.name || '')) {
        if (!nativeSeen[abs]) {
          nativeSeen[abs] = true;
          nativeJars.push({ path: abs, excludes: [] });
        }
      }
    }

    let done = 0;
    const total = tasks.length;
    this.setStatus('Downloading libraries (0/' + total + ')', 0);
    await U.pool(tasks, 6, async (t) => {
      await U.downloadFile(t.url, t.path, { sha1: t.sha1, size: t.size });
      done++;
      this.setStatus('Downloading libraries (' + done + '/' + total + ')', (done / total) * 100);
    });

    // Extract natives (flattened into the natives dir so java.library.path finds them)
    const nativesDir = path.join(versionsDir, launchId, 'natives');
    U.rmrf(nativesDir);
    U.ensureDir(nativesDir);
    for (const nj of nativeJars) {
      if (!U.exists(nj.path)) continue;
      let zip;
      try { zip = new AdmZip(nj.path); } catch (e) { this.log('Bad native jar ' + path.basename(nj.path)); continue; }
      for (const entry of zip.getEntries()) {
        if (entry.isDirectory) continue;
        let name = entry.entryName.replace(/\\/g, '/');
        if (name.charAt(0) === '/') name = name.slice(1);
        if (name.indexOf('META-INF/') === 0) continue;
        let excluded = false;
        for (const ex of nj.excludes) { if (name.indexOf(ex) === 0) { excluded = true; break; } }
        if (excluded) continue;
        if (!/\.(dll|so|dylib|jnilib)$/i.test(name)) continue;
        const dest = path.join(nativesDir, path.basename(name));
        try { fs.writeFileSync(dest, entry.getData()); } catch (e) { /* ignore */ }
      }
    }

    // Assets
    const assetIndexInfo = merged.assetIndex;
    let assetIndexId = (assetIndexInfo && assetIndexInfo.id) || merged.assets || 'legacy';
    let virtualDir = null;
    if (assetIndexInfo && assetIndexInfo.url) {
      const indexFile = path.join(assetsDir, 'indexes', assetIndexId + '.json');
      await U.downloadFile(assetIndexInfo.url, indexFile, { sha1: assetIndexInfo.sha1, size: assetIndexInfo.size });
      let idx = {};
      try { idx = JSON.parse(fs.readFileSync(indexFile, 'utf8')); } catch (e) { throw new Error('Invalid asset index ' + assetIndexId); }
      const objects = idx.objects || {};
      const keys = Object.keys(objects);
      const virtual = idx.virtual === true;
      const mapRes = idx.map_to_resources === true;
      if (virtual) { virtualDir = path.join(assetsDir, 'virtual', assetIndexId); U.ensureDir(virtualDir); }
      let aDone = 0;
      const aTotal = keys.length;
      this.setStatus('Downloading assets (0/' + aTotal + ')', 0);
      await U.pool(keys, 8, async (key) => {
        const o = objects[key];
        const h = o.hash;
        const sub = h.slice(0, 2);
        const objPath = path.join(assetsDir, 'objects', sub, h);
        await U.downloadFile(RESOURCES_URL + sub + '/' + h, objPath, { size: o.size });
        if (virtual || mapRes) {
          const baseDir = virtual ? virtualDir : path.join(this.gameDir, 'resources');
          const dest = path.join(baseDir, key.split('/').join(path.sep));
          let needCopy = true;
          try { if (U.exists(dest) && fs.statSync(dest).size === fs.statSync(objPath).size) needCopy = false; } catch (e) { needCopy = true; }
          if (needCopy) { U.ensureDir(path.dirname(dest)); fs.copyFileSync(objPath, dest); }
        }
        aDone++;
        if (aDone % 4 === 0 || aDone === aTotal) this.setStatus('Downloading assets (' + aDone + '/' + aTotal + ')', (aDone / aTotal) * 100);
      });
      if (aTotal === 0) this.setStatus('Assets ready', null);
    } else if (merged.assets) {
      assetIndexId = merged.assets;
    }

    return {
      jarPath: clientPath,
      libraryPaths: libraryPaths,
      librariesDir: librariesDir,
      nativesDir: nativesDir,
      assetsDir: assetsDir,
      assetsIndex: assetIndexId,
      virtualDir: virtualDir
    };
  }

  // ---------------------------------------------------------------- accounts

  addOfflineAccount(raw) {
    const name = String(raw == null ? '' : raw).trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
      this.accMsg = 'Username must be 3-16 characters: letters, numbers or _';
      this.log('Offline account not added: invalid username "' + name + '"');
      this.emit();
      return;
    }
    let idx = -1;
    for (let i = 0; i < this.config.accounts.length; i++) {
      const a = this.config.accounts[i];
      if (a.type === 'offline' && a.name.toLowerCase() === name.toLowerCase()) { idx = i; break; }
    }
    if (idx < 0) {
      if (this.config.accounts.length >= 5) {
        this.accMsg = 'Account list is full (max 5)';
        this.emit();
        return;
      }
      this.config.accounts.push({ type: 'offline', name: name, uuid: offlineUuid(name) });
      idx = this.config.accounts.length - 1;
      this.log('Offline account created: ' + name);
    }
    this.config.selectedAccount = idx;
    this.saveConfig();
    this.accMsg = 'Offline account "' + name + '" selected';
    this.emit();
  }

  selectAccount(index) {
    if (!(index >= 0 && index < this.config.accounts.length)) return;
    this.config.selectedAccount = index;
    this.saveConfig();
    this.accMsg = 'Selected ' + this.config.accounts[index].name;
    this.log('Account selected: ' + this.config.accounts[index].name);
    this.emit();
  }

  async oauthRequest(url, params) {
    const res = await U.request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
      body: new URLSearchParams(params).toString(),
      timeout: 20000
    });
    let data = {};
    try { data = JSON.parse(res.body.toString('utf8')); } catch (e) { data = {}; }
    return { status: res.status, data: data };
  }

  async xboxChain(msAccessToken) {
    // 1. Xbox Live
    let res = await U.request('https://user.auth.xboxlive.com/user/authenticate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'x-xbl-contract-version': '1' },
      body: JSON.stringify({
        Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + msAccessToken },
        RelyingParty: 'http://auth.xboxlive.com',
        TokenType: 'JWT'
      }),
      timeout: 25000
    });
    let xbl;
    try { xbl = JSON.parse(res.body.toString('utf8')); } catch (e) { xbl = {}; }
    if (res.status < 200 || res.status >= 300 || !xbl.Token) {
      throw new Error('Xbox Live sign-in failed (' + res.status + ')');
    }
    const uhs = xbl.DisplayClaims && xbl.DisplayClaims.xui && xbl.DisplayClaims.xui[0] && xbl.DisplayClaims.xui[0].uhs;
    if (!uhs) throw new Error('Xbox Live sign-in returned no user hash');

    // 2. XSTS
    res = await U.request('https://xsts.auth.xboxlive.com/xsts/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'x-xbl-contract-version': '1' },
      body: JSON.stringify({
        Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.Token] },
        RelyingParty: 'rp://api.minecraftservices.com/',
        TokenType: 'JWT'
      }),
      timeout: 25000
    });
    let xsts;
    try { xsts = JSON.parse(res.body.toString('utf8')); } catch (e) { xsts = {}; }
    if (res.status < 200 || res.status >= 300 || !xsts.Token) {
      const code = xsts.XErr;
      if (code === 2148916233) throw new Error('This Microsoft account has no Xbox profile yet. Sign in at minecraft.net once, then try again.');
      if (code === 2148916238) throw new Error('This is a child account. It must be added to a Microsoft family to play.');
      if (code === 2148916235) throw new Error('Xbox Live is not available in this account\'s country.');
      if (code === 2148916227) throw new Error('This account is banned from Xbox Live.');
      throw new Error('Xbox Live authorization failed' + (code ? ' (XErr ' + code + ')' : ' (' + res.status + ')'));
    }

    // 3. Minecraft services
    res = await U.request('https://api.minecraftservices.com/authentication/login_with_xbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ identityToken: 'XBL3.0 x=' + uhs + ';' + xsts.Token }),
      timeout: 25000
    });
    let mc;
    try { mc = JSON.parse(res.body.toString('utf8')); } catch (e) { mc = {}; }
    if (res.status < 200 || res.status >= 300 || !mc.access_token) {
      const detail = (mc.errorMessage || mc.error || mc.path || '').toString().slice(0, 140);
      throw new Error('Minecraft login failed (' + res.status + ')' + (detail ? ': ' + detail : ''));
    }

    // 4. Profile (also proves game ownership)
    res = await U.request('https://api.minecraftservices.com/minecraft/profile', {
      method: 'GET',
      headers: { 'Authorization': 'Bearer ' + mc.access_token, 'Accept': 'application/json' },
      timeout: 25000
    });
    let prof;
    try { prof = JSON.parse(res.body.toString('utf8')); } catch (e) { prof = {}; }
    if (res.status === 404 || !prof.id || !prof.name) {
      throw new Error('This Microsoft account does not own Minecraft: Java Edition (no Minecraft profile found).');
    }
    return { accessToken: mc.access_token, expiresIn: mc.expires_in || 86400, uuid: prof.id, name: prof.name, xuid: '' };
  }

  async refreshMsAccount(acc) {
    if (!acc.refreshToken) throw new Error('No saved Microsoft session - sign in again in Accounts.');
    const tok = await this.oauthRequest(MS_TOKEN_URL, {
      client_id: MS_CLIENT_ID, grant_type: 'refresh_token', refresh_token: acc.refreshToken, scope: MS_SCOPE
    });
    if (tok.status < 200 || tok.status >= 300 || !tok.data.access_token) {
      const d = tok.data && (tok.data.error_description || tok.data.error);
      throw new Error('Microsoft session expired - sign in again in Accounts' + (d ? ' (' + String(d).slice(0, 80) + ')' : ''));
    }
    const chain = await this.xboxChain(tok.data.access_token);
    acc.accessToken = chain.accessToken;
    acc.expiresAt = Date.now() + chain.expiresIn * 1000 - 60000;
    if (tok.data.refresh_token) acc.refreshToken = tok.data.refresh_token;
    acc.name = chain.name; acc.uuid = chain.uuid;
    this.saveConfig();
    this.log('Microsoft session refreshed for ' + acc.name);
    return acc;
  }

  async startMsLogin() {
    if (this.login.state === 'waiting') return;
    this.cancelMsLogin(true);
    this.login = { state: 'waiting', code: '--------', url: 'https://www.microsoft.com/link', msg: 'Requesting a sign-in code from Microsoft...' };
    this.emit();
    let dc;
    try {
      const res = await this.oauthRequest(MS_DEVICE_URL, { client_id: MS_CLIENT_ID, scope: MS_SCOPE });
      if (res.status < 200 || res.status >= 300 || !res.data.device_code) {
        throw new Error((res.data && (res.data.error_description || res.data.error)) || ('HTTP ' + res.status));
      }
      dc = res.data;
    } catch (e) {
      this.login = { state: 'error', code: '--------', url: 'https://www.microsoft.com/link', msg: 'Could not start Microsoft sign-in: ' + e.message };
      this.log('Microsoft sign-in failed to start: ' + e.message);
      this.emit();
      return;
    }
    this.login = {
      state: 'waiting',
      code: dc.user_code,
      url: dc.verification_uri || 'https://www.microsoft.com/link',
      msg: 'Waiting for you to approve the sign-in in your browser...'
    };
    this.log('Microsoft sign-in started. Code: ' + dc.user_code);
    this.emit();
    try { this.openExternal(this.login.url); } catch (e) { /* ignore */ }
    const poll = { cancelled: false };
    this.msPoll = poll;
    this.pollMsDeviceToken(dc, poll);
  }

  cancelMsLogin(silent) {
    if (this.msPoll) this.msPoll.cancelled = true;
    this.msPoll = null;
    if (!silent) {
      this.login = { state: 'idle', code: '--------', url: 'https://www.microsoft.com/link', msg: 'Sign-in cancelled' };
      this.emit();
    }
  }

  async pollMsDeviceToken(dc, poll) {
    let interval = Math.max(3, parseInt(dc.interval, 10) || 5);
    const deadline = Date.now() + Math.max(60, parseInt(dc.expires_in, 10) || 900) * 1000 - 5000;
    let networkErrors = 0;
    while (!poll.cancelled && Date.now() < deadline) {
      await sleep(interval * 1000);
      if (poll.cancelled || this.msPoll !== poll) return;
      let res;
      try {
        res = await this.oauthRequest(MS_TOKEN_URL, {
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          client_id: MS_CLIENT_ID,
          device_code: dc.device_code
        });
        networkErrors = 0;
      } catch (e) {
        networkErrors++;
        if (networkErrors >= 4) {
          this.login.state = 'error';
          this.login.msg = 'Network error while waiting for Microsoft sign-in: ' + e.message;
          this.emit();
          return;
        }
        continue;
      }
      if (res.status >= 200 && res.status < 300 && res.data.access_token) {
        if (poll.cancelled || this.msPoll !== poll) return;
        this.login.msg = 'Approved! Finishing Xbox Live + Minecraft sign-in...';
        this.login.state = 'waiting';
        this.emit();
        try {
          const chain = await this.xboxChain(res.data.access_token);
          if (poll.cancelled || this.msPoll !== poll) return;
          const acc = {
            type: 'ms', name: chain.name, uuid: chain.uuid,
            accessToken: chain.accessToken, refreshToken: res.data.refresh_token || '',
            expiresAt: Date.now() + chain.expiresIn * 1000 - 60000, xuid: chain.xuid || ''
          };
          let idx = -1;
          for (let i = 0; i < this.config.accounts.length; i++) {
            if (this.config.accounts[i].type === 'ms' && this.config.accounts[i].uuid === acc.uuid) { idx = i; break; }
          }
          if (idx >= 0) this.config.accounts[idx] = acc;
          else {
            if (this.config.accounts.length >= 5) throw new Error('Account list is full (max 5)');
            this.config.accounts.push(acc);
            idx = this.config.accounts.length - 1;
          }
          this.config.selectedAccount = idx;
          this.saveConfig();
          this.login = { state: 'success', code: dc.user_code, url: this.login.url, msg: 'Signed in as ' + acc.name };
          this.currentScreen = 'accounts';
          this.log('Microsoft account signed in: ' + acc.name);
          this.accMsg = 'Signed in as ' + acc.name;
          this.msPoll = null;
          this.emit();
        } catch (e) {
          if (poll.cancelled || this.msPoll !== poll) return;
          this.login.state = 'error';
          this.login.msg = e.message;
          this.log('Microsoft sign-in failed: ' + e.message);
          this.msPoll = null;
          this.emit();
        }
        return;
      }
      const err = res.data && res.data.error;
      if (err === 'authorization_pending') continue;
      if (err === 'slow_down') { interval += 5; continue; }
      if (poll.cancelled || this.msPoll !== poll) return;
      let msg = res.data && res.data.error_description ? String(res.data.error_description) : ('Sign-in failed: ' + (err || res.status));
      if (err === 'expired_token') msg = 'The sign-in code expired. Press CANCEL and try again.';
      if (err === 'authorization_declined') msg = 'Sign-in was declined in the browser.';
      this.login.state = 'error';
      this.login.msg = msg;
      this.log('Microsoft sign-in failed: ' + (err || res.status));
      this.msPoll = null;
      this.emit();
      return;
    }
    if (!poll.cancelled && this.msPoll === poll) {
      this.login.state = 'error';
      this.login.msg = 'The sign-in code expired. Press CANCEL and try again.';
      this.msPoll = null;
      this.emit();
    }
  }

  async buildAuth(acc) {
    if (acc.type === 'offline') {
      return { playerName: acc.name, uuid: acc.uuid, accessToken: '0', userType: 'legacy', xuid: '0' };
    }
    if (acc.type === 'ms') {
      if (!acc.accessToken || !acc.expiresAt || acc.expiresAt < Date.now() + 5 * 60 * 1000) {
        this.setStatus('Refreshing Microsoft session...', null);
        await this.refreshMsAccount(acc);
      }
      return { playerName: acc.name, uuid: acc.uuid, accessToken: acc.accessToken, userType: 'msa', xuid: acc.xuid || '0' };
    }
    throw new Error('Unsupported account type');
  }

  // ---------------------------------------------------------------- Modrinth

  // kind = 'mod' (Fabric mods) or 'resourcepack' (works with every Minecraft version that has packs).
  async searchModrinth(query, mcVersion, limit, kind) {
    const facets = kind === 'resourcepack'
      ? [['project_type:resourcepack'], ['versions:' + mcVersion]]
      : [['project_type:mod'], ['categories:fabric'], ['versions:' + mcVersion]];
    const params = new URLSearchParams({
      query: query || '',
      facets: JSON.stringify(facets),
      index: query ? 'relevance' : 'downloads',
      limit: String(limit || 5)
    });
    const data = await U.getJson(MODRINTH + '/search?' + params.toString(), { headers: MODRINTH_HEADERS, timeout: 20000 });
    return (data && Array.isArray(data.hits)) ? data.hits : [];
  }

  async getProjectVersions(ref, mcVersion, loader) {
    const q = { game_versions: JSON.stringify([mcVersion]) };
    if (loader) q.loaders = JSON.stringify([loader]);
    const params = new URLSearchParams(q);
    try {
      const arr = await U.getJson(MODRINTH + '/project/' + encodeURIComponent(ref) + '/version?' + params.toString(), { headers: MODRINTH_HEADERS, timeout: 20000 });
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      if (e.status === 404) return [];
      throw e;
    }
  }

  async downloadModFile(projectId, ver, file, mcVersion) {
    const modsDir = path.join(this.gameDir, 'mods');
    if (this.config.modsOwnerVersion !== mcVersion) await this.syncMods(mcVersion);
    U.ensureDir(modsDir);
    const mf = this.readModsManifest(modsDir);
    for (const fn of Object.keys(mf.entries)) {
      if (mf.entries[fn] && mf.entries[fn].projectId === projectId && fn !== file.filename) {
        U.rmrf(path.join(modsDir, fn));
        delete mf.entries[fn];
      }
    }
    this.setStatus('Downloading ' + file.filename + '...', null);
    const dest = path.join(modsDir, file.filename);
    await U.downloadFile(file.url, dest, { sha1: file.hashes && file.hashes.sha1, size: file.size });
    mf.entries[file.filename] = { projectId: projectId, versionNumber: ver.version_number || '', title: ver.name || file.filename };
    this.writeModsManifest(modsDir, mf);
    this.log('Installed mod file ' + file.filename);
  }

  async installProject(projectRef, mcVersion, loader, visited, stats) {
    let versions;
    try {
      versions = await this.getProjectVersions(projectRef, mcVersion, loader);
    } catch (e) {
      stats.failed.push(projectRef);
      this.log('Modrinth error for ' + projectRef + ': ' + e.message);
      return false;
    }
    if (!versions.length) {
      stats.skipped.push(projectRef);
      this.log('Not available for ' + mcVersion + ': ' + projectRef);
      return false;
    }
    const v = versions[0];
    const pid = v.project_id || projectRef;
    if (visited[pid]) return true;
    visited[pid] = true;
    const files = v.files || [];
    const file = files.find(f => f.primary) || files[0];
    if (!file || !/\.jar$/i.test(file.filename || '') || !file.url) {
      stats.skipped.push(projectRef);
      this.log('No .jar file for ' + projectRef + ' on ' + mcVersion);
      return false;
    }
    await this.downloadModFile(pid, v, file, mcVersion);
    stats.installed.push(projectRef);
    for (const dep of (v.dependencies || [])) {
      if (!dep || dep.dependency_type !== 'required') continue;
      if (dep.version_id) {
        try {
          const dv = await U.getJson(MODRINTH + '/version/' + encodeURIComponent(dep.version_id), { headers: MODRINTH_HEADERS, timeout: 20000 });
          const dp = dv.project_id || dep.project_id || dep.version_id;
          if (visited[dp]) continue;
          visited[dp] = true;
          const df = (dv.files || []).find(f => f.primary) || (dv.files || [])[0];
          if (df && /\.jar$/i.test(df.filename || '') && df.url) {
            await this.downloadModFile(dp, dv, df, mcVersion);
            stats.installed.push(dp);
          }
        } catch (e) {
          stats.failed.push(dep.project_id || dep.version_id);
          this.log('Dependency download failed: ' + e.message);
        }
      } else if (dep.project_id) {
        await this.installProject(dep.project_id, mcVersion, loader, visited, stats);
      }
    }
    return true;
  }

  async installFpsPack(mcVersion, loader) {
    const visited = {};
    const stats = { installed: [], skipped: [], failed: [] };
    this.log('Installing FPS pack for ' + mcVersion + ': ' + FPS_PACK.join(', '));
    for (const slug of FPS_PACK) {
      this.setStatus('FPS pack: installing ' + slug + '...', null);
      await this.installProject(slug, mcVersion, 'fabric', visited, stats);
    }
    this.log('FPS pack result for ' + mcVersion + ': ' + stats.installed.length + ' installed, ' + stats.skipped.length + ' skipped, ' + stats.failed.length + ' failed');
    if (!stats.installed.length) throw new Error('No FPS mods are available for ' + mcVersion);
    return stats;
  }

  markFpsPackDone(mcVersion) {
    let changed = false;
    if (this.config.fpsPackDone.indexOf(mcVersion) < 0) { this.config.fpsPackDone.push(mcVersion); changed = true; }
    if (this.config.fpsPackVersion !== FPS_PACK_VERSION) { this.config.fpsPackVersion = FPS_PACK_VERSION; changed = true; }
    if (changed) this.saveConfig();
  }

  // ---------------------------------------------------------------- resource packs (Modrinth)

  async downloadResourcePack(projectId, meta, ver, file, mcVersion) {
    const dir = this.packsDir();
    U.ensureDir(dir);
    const mf = this.readPacksManifest();
    const filename = path.basename(String(file.filename || (projectId + '.zip'))).replace(/[\\/:*?"<>|]/g, '_');
    // A newer file for the same project replaces the old one (and its options.txt entry).
    for (const fn of Object.keys(mf.entries)) {
      if (fn !== filename && mf.entries[fn] && mf.entries[fn].projectId === projectId) {
        U.rmrf(path.join(dir, fn));
        delete mf.entries[fn];
        this.setResourcePackOption(fn, false);
      }
    }
    this.setStatus('Downloading ' + filename + '...', null);
    const dest = path.join(dir, filename);
    await U.downloadFile(file.url, dest, { sha1: file.hashes && file.hashes.sha1, size: file.size });
    mf.entries[filename] = {
      projectId: projectId,
      title: (meta && meta.title) || ver.name || filename,
      versionNumber: ver.version_number || '',
      iconUrl: (meta && meta.iconUrl) || '',
      installedAt: Date.now()
    };
    this.writePacksManifest(mf);
    this.setResourcePackOption(filename, true);
    this.log('Installed resource pack ' + filename + ' (enabled in Minecraft' + (mcVersion ? ' for ' + mcVersion : '') + ')');
    return filename;
  }

  async installResourcePack(projectRef, meta, mcVersion) {
    const versions = await this.getProjectVersions(projectRef, mcVersion, null);
    const usable = (versions || []).filter(v => (v.files || []).some(f => /\.zip$/i.test(f.filename || '') && f.url));
    // API returns newest first: prefer the newest full release, otherwise the newest beta/alpha.
    const v = usable.find(x => x.version_type === 'release') || usable[0];
    if (!v) {
      this.log('No compatible resource pack file for ' + mcVersion + ': ' + projectRef);
      return null;
    }
    const files = v.files || [];
    const file = files.find(f => /\.zip$/i.test(f.filename || '') && f.url && f.primary) || files.find(f => /\.zip$/i.test(f.filename || '') && f.url);
    if (!file) return null;
    const filename = await this.downloadResourcePack(v.project_id || projectRef, meta, v, file, mcVersion);
    return { version: v, filename: filename };
  }

  // ---------------------------------------------------------------- launch

  async launch() {
    if (this.launchState === 'running') { this.setStatus('Minecraft is already running', null); return; }
    if (this.busy) return;
    await this.withBusy('launch', 'Preparing launch...', async () => {
      const acc = this.currentAccount();
      if (!acc) throw new Error('No account selected - open Accounts and create an offline account first');
      if (!this.manifest) await this.ensureManifest();
      let mcV = this.config.version.id;
      if (!mcV) throw new Error('No version selected');
      if (!this.manifest.versions.find(v => v.id === mcV)) {
        const latest = this.manifest.latest || {};
        const pick = this.manifest.versions.find(v => v.id === latest.release) || this.manifest.versions[0];
        if (!pick) throw new Error('No versions available');
        mcV = pick.id;
        this.config.version = { id: pick.id, type: pick.type };
        this.saveConfig();
      }
      await this.syncMods(mcV);
      await this.learnVersion(mcV).catch(() => {});
      const auth = await this.buildAuth(acc);
      // Keep offline skin pack & VIP Discord cape synced before launching
      if (acc.type === 'offline' && this.config.skin && this.config.skin.id) {
        try { this.syncOfflineSkin(this.config.skin, acc.name); } catch (e) { this.log('Skin sync skipped: ' + e.message); }
      }
      if (this.config.vipCapeEquipped) {
        try { this.syncVipCape(acc.name); } catch (e) { this.log('VIP cape sync skipped: ' + e.message); }
      }
      // Keep custom RyZone Client in-game UI mod synced on MC 26.3+ (requires Fabric API)
      if (this.config.lowEndPreset) {
        try { this.syncRyZoneClientMod(mcV); } catch (e) { this.log('RyZone Client mod sync skipped: ' + e.message); }
      }

      // Automatic Turbo FPS pack when the low-end preset is on:
      // - fresh version with no mods: install the whole pack
      // - existing install from an older pack generation: one-time top-up upgrade to the current pack
      let loader = null;
      let loaderChecked = false;
      try { loader = await this.fabricLoaderFor(mcV); loaderChecked = true; } catch (e) { this.log('Fabric check failed: ' + e.message); }
      if (this.config.lowEndPreset && loader) {
        const modsNow = this.countInstalledMods(mcV);
        const packVer = typeof this.config.fpsPackVersion === 'number' ? this.config.fpsPackVersion : 0;
        const packDone = this.config.fpsPackDone.indexOf(mcV) >= 0 && packVer >= FPS_PACK_VERSION;
        const upgrade = packVer < FPS_PACK_VERSION;
        if (!packDone && (modsNow === 0 || upgrade)) {
          this.setStatus((upgrade && modsNow > 0 ? 'Upgrading Turbo FPS pack for ' : 'Installing one-time FPS pack for ') + mcV + '...', null);
          try {
            if (upgrade && modsNow > 0) this.log('Upgrading FPS pack to v' + FPS_PACK_VERSION + ' (adding chunk, lighting and culling optimizations)');
            const stats = await this.installFpsPack(mcV, loader);
            this.markFpsPackDone(mcV);
            this.modMsg = 'TURBO FPS PACK: ' + stats.installed.length + ' MODS INSTALLED FOR ' + mcV;
            this.log('FPS pack v' + FPS_PACK_VERSION + ' installed automatically (low-end preset): ' + stats.installed.length + ' mods');
          } catch (e) {
            this.log('FPS pack skipped: ' + e.message);
          }
        }
      }

      const modsNow = this.countInstalledMods(mcV);
      let targetId = mcV;
      let usingFabric = false;
      if (modsNow > 0) {
        if (!loader && !loaderChecked) { try { loader = await this.fabricLoaderFor(mcV); } catch (e) { /* ignore */ } }
        if (loader) {
          targetId = await this.ensureFabric(mcV, loader);
          usingFabric = true;
        } else {
          this.log('WARNING: ' + modsNow + ' mod file(s) are installed but Fabric is not available for ' + mcV + ' - launching vanilla (mods ignored)');
        }
      }

      const merged = await this.resolveVersion(targetId);
      const javaMajor = (merged.javaVersion && merged.javaVersion.majorVersion) || 8;
      this.setStatus('Checking Java ' + javaMajor + '...', null);
      const java = await this.ensureJava(javaMajor);
      const installed = await this.installVersion(merged, targetId);

      const classpath = [installed.jarPath].concat(installed.libraryPaths).join(';');
      const ram = this.config.ramMb;
      const lowEnd = !!this.config.lowEndPreset;
      const jvmPrefix = ['-Xms' + Math.min(512, ram) + 'M', '-Xmx' + ram + 'M'];
      if (lowEnd) {
        jvmPrefix.push('-XX:G1HeapRegionSize=' + (ram <= 2048 ? '4M' : '8M'));
        for (const f of AIKAR_FLAGS) jvmPrefix.push(f);
        jvmPrefix.push('-Dfml.earlyprogresswindow=false');
      }
      jvmPrefix.push('-Dlog4j2.formatMsgNoLookups=true');
      let videoTuned = 0;
      let modCfgTuned = 0;
      if (lowEnd) {
        videoTuned = this.applyLowEndOptions();
        modCfgTuned = this.applyLowEndModConfigs();
        if (videoTuned > 0) this.log('Low-end video profile applied (' + videoTuned + ' settings): ' + LOWEND_WINDOW.width + 'x' + LOWEND_WINDOW.height + ' window, render 6, clouds off, instant chunks, vsync off');
        if (modCfgTuned > 0) this.log('Low-end mod configs tuned (' + modCfgTuned + ' settings): culling enabled, chunk builder threads optimised');
      }
      const args = MC.buildLaunchArgs(merged, {
        playerName: auth.playerName,
        uuid: auth.uuid,
        accessToken: auth.accessToken,
        userType: auth.userType,
        xuid: auth.xuid,
        versionName: merged.id,
        gameDir: this.gameDir,
        assetsDir: installed.assetsDir,
        assetIndexId: installed.assetsIndex,
        nativesDir: installed.nativesDir,
        classpath: classpath,
        librariesDir: installed.librariesDir,
        virtualAssetsDir: installed.virtualDir,
        jvmPrefix: jvmPrefix,
        features: lowEnd ? { has_custom_resolution: true } : undefined,
        resolution_width: String(LOWEND_WINDOW.width),
        resolution_height: String(LOWEND_WINDOW.height)
      });

      const packNote = lowEnd ? (' | Turbo preset v' + FPS_PACK_VERSION + ' (' + LOWEND_WINDOW.width + 'x' + LOWEND_WINDOW.height + ', render 6)') : '';
      this.log('Launching Minecraft ' + mcV + (usingFabric ? ' with Fabric' : ' (vanilla)') + ' | Java ' + javaMajor + ' | ' + ram + ' MB RAM' + packNote);
      this.log('Game dir: ' + this.gameDir);

      const self = this;
      let child;
      try {
        child = spawn(java.javaExe, args, { cwd: this.gameDir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (e) {
        throw new Error('Could not start Java: ' + e.message);
      }
      this.gameProc = child;
      let spawned = false;
      child.on('error', function (err) {
        self.log('Java process error: ' + err.message);
        self.gameProc = null;
        if (self.launchState === 'running') {
          self.launchState = 'idle';
          self.setStatus('Error: could not start Java: ' + err.message, null);
        }
        self.emit();
      });
      const onData = (chunk) => {
        if (!spawned) {
          spawned = true;
          self.launchState = 'running';
          self.setStatus('Minecraft is running', null);
          self.emit();
        }
        const text = String(chunk);
        for (const raw of text.split(/\r?\n/)) {
          const line = raw.trim();
          if (line) self.log('GAME: ' + line);
        }
      };
      child.stdout.on('data', onData);
      child.stderr.on('data', onData);
      child.on('exit', function (code, signal) {
        self.gameProc = null;
        const wasRunning = self.launchState === 'running';
        self.launchState = 'idle';
        self.log('Minecraft exited (' + (signal ? 'signal ' + signal : 'code ' + code) + ')');
        self.setStatus(code === 0 ? 'Game closed - ready when you are' : ('Game exited with code ' + code + (wasRunning ? ' - check the console' : '')), null);
        self.emit();
      });
      // Give the process a brief moment to fail fast (e.g. bad flags / missing file)
      await sleep(400);
      if (!this.gameProc) throw new Error('Java exited immediately - check the console');
      if (!spawned) {
        // No output yet is normal (game still starting); mark running once the process is alive.
        self.launchState = 'running';
        self.setStatus('Minecraft is running', null);
      }
    });
  }

  // ---------------------------------------------------------------- handlers

  async modSearch(query) {
    query = String(query == null ? '' : query).trim();
    if (this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    await this.withBusy('search', 'Searching Modrinth...', async () => {
      let loader;
      try { loader = await this.fabricLoaderFor(mcV); }
      catch (e) { this.modMsg = 'FABRIC CHECK FAILED: ' + e.message; throw e; }
      await this.doSearchIntoState(query, mcV, loader);
    });
  }

  async doSearchIntoState(query, mcV, loader) {
    if (!loader) {
      this.modState = {
        version: mcV, query: query, hits: [],
        title: 'MODS NEED FABRIC - NOT AVAILABLE FOR ' + mcV,
        msg: 'FABRIC WORKS ON 1.14+ AND MOST SNAPSHOTS'
      };
      this.modMsg = 'FABRIC IS NOT AVAILABLE FOR ' + mcV;
      this.setStatus('Fabric is not available for ' + mcV, null);
      this.emit();
      return;
    }
    const hits = await this.searchModrinth(query, mcV, LIST_LIMIT);
    this.modState = {
      version: mcV, query: query, hits: hits,
      title: query ? ('RESULTS FOR "' + query + '" - ' + mcV + ' (' + hits.length + ')') : ('POPULAR MODS FOR ' + mcV + ' (' + hits.length + ')'),
      msg: hits.length ? 'SCROLL LIST & CLICK + ADD (DEPENDENCIES AUTO-INSTALL)' : 'NO MODS FOUND'
    };
    this.modMsg = this.modState.msg;
    this.setStatus(hits.length ? ('Found ' + hits.length + ' mods for ' + mcV) : 'No mods found', null);
  }

  async openMods() {
    if (this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    await this.withBusy('mods', 'Loading mods...', async () => {
      let loader = null, checkError = null;
      try { loader = await this.fabricLoaderFor(mcV); } catch (e) { checkError = e; }
      if (checkError) {
        this.modMsg = 'FABRIC CHECK FAILED: ' + checkError.message;
        this.setStatus('Mods ready');
        return;
      }
      if (this.modState.version !== mcV || !this.modState.title) {
        this.modState = { version: mcV, query: '', hits: [], title: '' };
        await this.doSearchIntoState('', mcV, loader);
        return;
      }
      this.setStatus('Mods ready', null);
    });
  }

  async modInstall(projectId) {
    projectId = String(projectId == null ? '' : projectId).trim();
    if (!projectId || this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    const hit = (this.modState.hits || []).find(h => h.project_id === projectId) || null;
    const title = hit ? (hit.title || hit.slug || projectId) : projectId;
    const iconUrl = hit ? (hit.icon_url || '') : '';
    this.busyItemId = projectId;
    this.emitFx('adding', title, true, iconUrl);
    await this.withBusy('install', 'Installing ' + title + '...', async () => {
      try {
        let loader;
        try { loader = await this.fabricLoaderFor(mcV); }
        catch (e) { this.modMsg = 'FABRIC CHECK FAILED: ' + e.message; throw e; }
        if (!loader) {
          this.modMsg = 'FABRIC IS NOT AVAILABLE FOR ' + mcV;
          this.setStatus('Fabric is not available for ' + mcV, null);
          this.emitFx('error', 'Fabric unavailable for ' + mcV, false, '');
          return;
        }
        await this.syncMods(mcV);
        const visited = {}; const stats = { installed: [], skipped: [], failed: [] };
        await this.installProject(projectId, mcV, 'fabric', visited, stats);
        const files = this.countInstalledMods(mcV);
        if (stats.installed.length) {
          this.modMsg = 'INSTALLED ' + stats.installed.length + ' MOD FILE' + (stats.installed.length > 1 ? 'S' : '') + (stats.skipped.length ? ' - ' + stats.skipped.length + ' SKIPPED' : '') + (stats.failed.length ? ' - ' + stats.failed.length + ' FAILED' : '') + ' - ' + files + ' TOTAL';
          this.setStatus('Mod installed - ' + files + ' mod files for ' + mcV, null);
          this.emitFx('mod-added', title, true, iconUrl);
        } else {
          this.modMsg = stats.failed.length ? 'INSTALL FAILED - SEE CONSOLE' : 'NO COMPATIBLE FILE FOUND FOR ' + mcV;
          this.setStatus(stats.failed.length ? 'Mod install failed - see console' : 'No compatible file for ' + mcV, null);
          this.emitFx('error', title, false, iconUrl);
        }
      } finally {
        this.busyItemId = '';
      }
    });
  }

  async modFpsPack() {
    if (this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    this.emitFx('adding', 'Turbo FPS Pack', true, '');
    await this.withBusy('fps', 'Checking Fabric...', async () => {
      let loader;
      try { loader = await this.fabricLoaderFor(mcV); }
      catch (e) { this.modMsg = 'FABRIC CHECK FAILED: ' + e.message; throw e; }
      if (!loader) {
        this.modState = { version: mcV, query: '', hits: [], title: 'FPS PACK NEEDS FABRIC - UNAVAILABLE FOR ' + mcV, msg: '' };
        this.modMsg = 'FABRIC IS NOT AVAILABLE FOR ' + mcV + ' - TRY 1.16.5 TO 1.21.X';
        this.setStatus('Fabric is not available for ' + mcV, null);
        this.emitFx('error', 'Fabric unavailable for ' + mcV, false, '');
        return;
      }
      await this.syncMods(mcV);
      const stats = await this.installFpsPack(mcV, loader);
      const files = this.countInstalledMods(mcV);
      this.modMsg = 'FPS PACK: ' + stats.installed.length + ' INSTALLED' + (stats.skipped.length ? ' - ' + stats.skipped.length + ' NOT AVAILABLE FOR ' + mcV : '') + (stats.failed.length ? ' - ' + stats.failed.length + ' FAILED' : '') + ' - ' + files + ' MOD FILES TOTAL';
      if (stats.installed.length) {
        this.markFpsPackDone(mcV);
        this.emitFx('fps-added', stats.installed.length + ' Turbo Mods Added!', true, '');
      }
      this.setStatus('Turbo FPS pack ready for ' + mcV, null);
    });
  }

  async modClear() {
    if (this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    await this.withBusy('mods', 'Clearing mods...', async () => {
      await this.syncMods(mcV);
      const dir = path.join(this.gameDir, 'mods');
      U.ensureDir(dir);
      let removed = 0;
      for (const f of fs.readdirSync(dir)) {
        if (/\.jar$/i.test(f) || f === '.ay-mods.json') {
          try { fs.unlinkSync(path.join(dir, f)); removed++; } catch (e) { /* ignore */ }
        }
      }
      const i = this.config.fpsPackDone.indexOf(mcV);
      if (i >= 0) this.config.fpsPackDone.splice(i, 1);
      this.saveConfig();
      this.modMsg = 'REMOVED ' + removed + ' MOD FILES FOR ' + mcV;
      this.log('Cleared mods for ' + mcV);
      this.setStatus('Mods cleared for ' + mcV, null);
    });
  }

  // ---------------------------------------------------------------- resource pack handlers

  async packSearch(query) {
    query = String(query == null ? '' : query).trim();
    if (this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    await this.withBusy('search', 'Searching Modrinth packs...', async () => {
      await this.doPackSearch(query, mcV);
    });
  }

  async doPackSearch(query, mcV) {
    const hits = await this.searchModrinth(query, mcV, LIST_LIMIT, 'resourcepack');
    this.packState = {
      version: mcV, query: query, hits: hits, mode: 'browse',
      title: query ? ('RESOURCE PACKS FOR "' + query + '" - ' + mcV + ' (' + hits.length + ')') : ('TOP RESOURCE PACKS FOR ' + mcV + ' (' + hits.length + ')'),
      msg: hits.length ? 'SCROLL LIST & CLICK + ADD - ENABLED IN MINECRAFT AUTOMATICALLY' : 'NO RESOURCE PACKS FOUND FOR ' + mcV
    };
    this.packMsg = this.packState.msg;
    this.setStatus(hits.length ? ('Found ' + hits.length + ' resource packs for ' + mcV) : 'No resource packs found', null);
  }

  async openPacks() {
    if (this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    await this.withBusy('packs', 'Loading resource packs...', async () => {
      if (this.packState.mode !== 'browse' || this.packState.version !== mcV || !this.packState.title) {
        await this.doPackSearch('', mcV);
        return;
      }
      this.setStatus('Resource packs ready', null);
    });
  }

  // Back to the browse list without losing the last search results.
  async packBrowse() {
    if (this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    if (this.packState.mode !== 'installed' && this.packState.version === mcV && this.packState.title) {
      this.packMsg = this.packState.msg || '';
      this.emit();
      return;
    }
    if (this.packState.version === mcV && this.packState.title && (this.packState.hits || []).length) {
      this.packState.mode = 'browse';
      this.packMsg = this.packState.msg || '';
      this.setStatus('Resource packs ready', null);
      this.emit();
      return;
    }
    await this.withBusy('packs', 'Loading resource packs...', async () => {
      await this.doPackSearch('', mcV);
    });
  }

  packInstalled() {
    if (this.busy) return;
    this.packState.mode = 'installed';
    this.packMsg = '';
    this.emit();
  }

  async packInstall(projectId) {
    projectId = String(projectId == null ? '' : projectId).trim();
    if (!projectId || this.busy) return;
    const mcV = this.config.version.id;
    if (!mcV) return;
    const hit = (this.packState.hits || []).find(h => h.project_id === projectId) || null;
    const meta = {
      title: hit ? (hit.title || hit.slug || projectId) : projectId,
      iconUrl: hit ? (hit.icon_url || '') : ''
    };
    this.busyItemId = projectId;
    this.emitFx('adding', meta.title, true, meta.iconUrl);
    await this.withBusy('pack', 'Installing ' + meta.title + '...', async () => {
      try {
        this.setStatus('Finding a resource pack file for ' + mcV + '...', null);
        const res = await this.installResourcePack(projectId, meta, mcV);
        if (!res) {
          this.packMsg = 'NO COMPATIBLE RESOURCE PACK FILE FOUND FOR ' + mcV;
          this.setStatus('No compatible resource pack for ' + mcV, null);
          this.emitFx('error', meta.title, false, meta.iconUrl);
          return;
        }
        const n = this.listInstalledPacks().length;
        this.packMsg = 'INSTALLED "' + meta.title + '" - ENABLED IN MINECRAFT - ' + n + ' PACK' + (n === 1 ? '' : 'S') + ' INSTALLED';
        this.setStatus('Resource pack installed - enabled in Minecraft', null);
        this.emitFx('pack-added', meta.title, true, meta.iconUrl);
      } finally {
        this.busyItemId = '';
      }
    });
  }

  async packRemove(fileId) {
    fileId = path.basename(String(fileId == null ? '' : fileId).trim());
    if (!fileId || this.busy) return;
    this.busyItemId = fileId;
    await this.withBusy('pack', 'Removing resource pack...', async () => {
      try {
        const dir = this.packsDir();
        const mf = this.readPacksManifest();
        const known = Object.prototype.hasOwnProperty.call(mf.entries, fileId);
        let removed = false;
        try {
          const fp = path.join(dir, fileId);
          if (fs.existsSync(fp)) { fs.unlinkSync(fp); removed = true; }
        } catch (e) { this.log('Could not delete ' + fileId + ': ' + e.message); }
        if (known) { delete mf.entries[fileId]; this.writePacksManifest(mf); }
        this.setResourcePackOption(fileId, false);
        this.packMsg = removed ? ('REMOVED "' + fileId + '" FROM RESOURCE PACKS') : ('COULD NOT REMOVE ' + fileId);
        if (removed) {
          this.log('Removed resource pack ' + fileId);
          this.emitFx('removed', fileId, true, '');
        }
        this.setStatus(removed ? 'Resource pack removed' : 'Could not remove resource pack', null);
      } finally {
        this.busyItemId = '';
      }
    });
  }

  async selectVersion(id) {
    id = String(id == null ? '' : id).trim();
    if (!id || this.busy) return;
    const entry = this.manifest && this.manifest.versions.find(v => v.id === id);
    if (!entry) { this.log('Unknown version: ' + id); return; }
    await this.withBusy('select', 'Selecting ' + id + '...', async () => {
      this.config.version = { id: entry.id, type: entry.type };
      await this.syncMods(entry.id);
      this.modState = { version: null, query: '', hits: [], title: '', msg: '' };
      this.modMsg = '';
      this.packState = { version: null, query: '', hits: [], title: '', msg: '', mode: 'browse' };
      this.packMsg = '';
      this.saveConfig();
      await this.learnVersion(entry.id).catch(() => {});
      this.setStatus('Selected Minecraft ' + entry.id, null);
      this.log('Selected version ' + entry.id + ' (' + typeLabel(entry.type) + ')');
    });
    this.emit();
  }

  changeRam(delta) {
    const step = 256;
    const next = Math.max(512, Math.min(this.maxRamMb(), this.config.ramMb + Math.sign(delta) * step));
    if (next === this.config.ramMb) return;
    this.config.ramMb = next;
    this.saveConfig();
    this.log('Memory set to ' + next + ' MB');
    this.emit();
  }

  togglePreset() {
    this.config.lowEndPreset = !this.config.lowEndPreset;
    this.saveConfig();
    this.log('Low-end preset ' + (this.config.lowEndPreset ? 'enabled' : 'disabled'));
    this.emit();
  }

  // ---------------------------------------------------------------- appearance (theme / background / icon)

  bgFile() { return path.join(this.appearanceDir, 'bg.jpg'); }
  iconPngFile() { return path.join(this.appearanceDir, 'icon.png'); }
  iconIcoFile() {
    const cfg = this.config || {};
    const name = (typeof cfg.customIconIco === 'string' && /^custom-icon-\d+\.ico$/.test(cfg.customIconIco))
      ? cfg.customIconIco
      : 'custom-icon.ico';
    return path.join(this.appearanceDir, name);
  }

  getAppearanceInfo() {
    const cfg = this.config || this.defaultConfig();
    const theme = themeById(cfg.theme || 'red');
    const hasBg = U.exists(this.bgFile());
    const hasIcon = U.exists(this.iconPngFile()) && U.exists(this.iconIcoFile());
    return {
      theme: themeInfo(theme.id),
      hasBg,
      hasIcon,
      bgStrength: typeof cfg.bgStrength === 'number' ? cfg.bgStrength : 30,
      bgFile: hasBg ? this.bgFile() : '',
      iconPng: hasIcon ? this.iconPngFile() : '',
      iconIco: hasIcon ? this.iconIcoFile() : '',
      rev: this.appearanceRev,
      msg: this.appearanceMsg || ''
    };
  }

  // Data URL payload for the renderer (appearance panel previews + custom background).
  getAppearancePayload() {
    const info = this.getAppearanceInfo();
    const out = {
      theme: info.theme, themes: THEMES.map(t => themeInfo(t.id)),
      hasBg: info.hasBg, hasIcon: info.hasIcon,
      bgStrength: info.bgStrength, rev: info.rev,
      bgDataUrl: '', iconDataUrl: ''
    };
    try {
      if (info.hasBg) out.bgDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(info.bgFile).toString('base64');
    } catch (e) { out.bgDataUrl = ''; }
    try {
      if (info.hasIcon) out.iconDataUrl = 'data:image/png;base64,' + fs.readFileSync(info.iconPng).toString('base64');
    } catch (e) { out.iconDataUrl = ''; }
    return out;
  }

  // Cache read before the engine is ready (loading screen + window icon at startup).
  writeAppearanceCache() {
    const info = this.getAppearanceInfo();
    const cache = {
      theme: info.theme.id,
      hasBg: info.hasBg,
      hasIcon: info.hasIcon,
      bgStrength: info.bgStrength,
      iconIco: info.iconIco,
      iconPng: info.iconPng,
      bgFile: info.bgFile,
      rev: info.rev,
      updated: Date.now()
    };
    try {
      U.ensureDir(this.rootDir);
      fs.writeFileSync(path.join(this.rootDir, 'theme.json'), JSON.stringify(cache, null, 2));
    } catch (e) { this.log('Could not save theme cache: ' + e.message); }
    return cache;
  }

  notifyAppearance() {
    this.appearanceRev++;
    const info = this.getAppearanceInfo();
    try { this.writeAppearanceCache(); } catch (e) { /* ignore */ }
    try {
      if (typeof this.opts.onAppearance === 'function') this.opts.onAppearance(info);
    } catch (e) { this.log('Appearance hook failed: ' + e.message); }
    return info;
  }

  openAppearance() {
    this.currentScreen = 'appearance';
    if (!this.appearanceMsg) this.appearanceMsg = 'PICK A THEME OR ADD YOUR OWN PHOTO AND ICON';
    this.emit();
  }

  setTheme(id) {
    id = String(id == null ? '' : id).trim().toLowerCase();
    if (!isValidTheme(id)) {
      this.appearanceMsg = 'UNKNOWN THEME';
      this.emit();
      return;
    }
    this.config.theme = id;
    this.saveConfig();
    const t = themeById(id);
    this.appearanceMsg = 'THEME SET TO ' + t.name.toUpperCase() + (id === 'red' ? ' - DEFAULT RED & WHITE' : '');
    this.log('Theme changed to ' + t.name + ' (' + id + ')');
    this.notifyAppearance();
    this.emit();
  }

  setBgStrength(value) {
    let n = parseInt(value, 10);
    if (!isFinite(n)) return;
    n = Math.max(10, Math.min(60, Math.round(n / 5) * 5));
    if (n === this.config.bgStrength) return;
    this.config.bgStrength = n;
    this.saveConfig();
    this.notifyAppearance();
    this.emit();
  }

  clearBg() {
    try { if (U.exists(this.bgFile())) fs.unlinkSync(this.bgFile()); } catch (e) { this.log('Could not remove background: ' + e.message); }
    this.appearanceMsg = 'CUSTOM BACKGROUND REMOVED';
    this.log('Custom background removed');
    this.notifyAppearance();
    this.emit();
  }

  removeCustomIconFiles(keepName) {
    let names = [];
    try { names = fs.readdirSync(this.appearanceDir); } catch (e) { names = []; }
    for (const n of names) {
      const isIco = /^custom-icon(-\d+)?\.ico$/i.test(n);
      if (!isIco && n !== 'icon.png') continue;
      if (keepName) {
        // Importing a new icon: keep the freshly written .ico + icon.png, drop older .ico files.
        if (isIco && n !== keepName) { try { fs.unlinkSync(path.join(this.appearanceDir, n)); } catch (e) { /* ignore */ } }
        continue;
      }
      try { fs.unlinkSync(path.join(this.appearanceDir, n)); } catch (e) { /* ignore */ }
    }
  }

  clearIcon() {
    this.removeCustomIconFiles('');
    this.config.customIconIco = '';
    this.saveConfig();
    this.appearanceMsg = 'CUSTOM ICON REMOVED - USING THE THEME ICON';
    this.log('Custom launcher icon removed');
    this.notifyAppearance();
    this.emit();
  }

  // Scans and imports a user-picked picture as the launcher background or custom icon.
  // Runs entirely on-device: signature whitelist (no SVG/scripts), file-name screen,
  // real decode, dimension checks, blank-image check, then re-encode through the image
  // decoder (which strips EXIF/metadata and any embedded payloads).
  async importImage(kind, filePath) {
    kind = String(kind == null ? '' : kind).trim().toLowerCase();
    if (kind !== 'bg' && kind !== 'icon') return { ok: false, message: 'UNKNOWN IMAGE TYPE' };
    const fail = (msg) => {
      this.appearanceMsg = msg;
      this.log('Image scan rejected (' + kind + '): ' + msg);
      this.emit();
      return { ok: false, message: msg };
    };
    const succeed = (msg) => {
      this.appearanceMsg = msg;
      this.log('Image scan accepted (' + kind + '): ' + msg);
      this.notifyAppearance();
      this.emit();
      return { ok: true, message: msg };
    };
    const tools = this.opts.imageTools;
    if (!tools || typeof tools.decode !== 'function') return fail('IMAGE IMPORT IS ONLY AVAILABLE IN THE DESKTOP APP');
    filePath = String(filePath || '').trim().replace(/^"|"$/g, '');
    if (!filePath) return fail('NO FILE SELECTED');
    let st;
    try { st = fs.statSync(filePath); } catch (e) { return fail('FILE NOT FOUND'); }
    if (!st.isFile()) return fail('NOT A FILE');
    if (st.size < 200) return fail('FILE IS TOO SMALL TO BE A PICTURE');
    if (st.size > 15 * 1024 * 1024) return fail('PICTURE IS LARGER THAN 15 MB');
    let buf;
    try { buf = fs.readFileSync(filePath); } catch (e) { return fail('COULD NOT READ THE FILE'); }
    // scan 1: real file signature (PNG / JPEG only; SVG, GIF, WEBP, BMP, ICO and HTML rejected)
    const sig = sniffImage(buf);
    if (!sig) return fail('UNSUPPORTED OR UNSAFE FILE - USE A REAL PNG OR JPG PICTURE (SVG, GIF, WEBP AND BMP ARE NOT ACCEPTED)');
    // scan 2: obvious inappropriate words in the file name
    const nameScan = scanFileName(path.basename(filePath));
    if (!nameScan.ok) return fail(nameScan.reason);
    // scan 3: real decode with the image decoder (catches corrupt files / fake extensions)
    let decoded = null;
    try { decoded = tools.decode(buf); } catch (e) { decoded = null; }
    if (!decoded || !decoded.width || !decoded.height) return fail('THE FILE IS NOT A VALID OR READABLE PICTURE (CORRUPT OR FAKE EXTENSION)');
    const w = decoded.width, h = decoded.height;
    if (w < 64 || h < 64) return fail('PICTURE IS TOO SMALL - MINIMUM 64 X 64 PIXELS');
    if (w > 12000 || h > 12000 || w * h > 40000000) return fail('PICTURE DIMENSIONS ARE TOO LARGE');
    const ratio = w / h;
    if (kind === 'bg' && (ratio < 1.15 || ratio > 2.6)) return fail('USE A LANDSCAPE PICTURE FOR THE BACKGROUND (FOR EXAMPLE 16:9 OR 4:3)');
    // scan 4: blank / broken image check
    let stats = null;
    try { stats = typeof tools.pixelStats === 'function' ? tools.pixelStats(decoded.img) : null; } catch (e) { stats = null; }
    if (stats && (stats.stddev < 4 || stats.colors < 4)) return fail('THE PICTURE LOOKS BLANK OR BROKEN - PICK A REAL PHOTO');
    // scan 5: re-encode to a clean, fixed-size file (metadata and hidden payloads are dropped)
    try {
      U.ensureDir(this.appearanceDir);
      if (kind === 'bg') {
        const jpg = tools.makeBackground(decoded.img, 1280, 720);
        if (!jpg || jpg.length < 500) return fail('COULD NOT PREPARE THE BACKGROUND PICTURE');
        fs.writeFileSync(this.bgFile(), jpg);
        return succeed('PICTURE SCANNED AND SET AS BACKGROUND (' + w + 'X' + h + ' - RESIZED TO 1280X720, METADATA STRIPPED)');
      }
      const png256 = tools.makeIconPng(decoded.img, 256);
      if (!png256 || png256.length < 200) return fail('COULD NOT PREPARE THE ICON PICTURE');
      const sizes = [256, 64, 48, 32, 24, 16];
      const pngs = sizes.map(s => ({ size: s, data: s === 256 ? png256 : tools.makeIconPng(decoded.img, s) }));
      const ico = icoFromPngs(pngs);
      const icoName = 'custom-icon-' + Date.now() + '.ico';
      fs.writeFileSync(this.iconPngFile(), png256);
      fs.writeFileSync(path.join(this.appearanceDir, icoName), ico);
      this.config.customIconIco = icoName;
      this.saveConfig();
      this.removeCustomIconFiles(icoName);
      return succeed('PICTURE SCANNED AND SET AS ICON (' + w + 'X' + h + ' - RESIZED TO 256X256, METADATA STRIPPED)');
    } catch (e) {
      return fail('PICTURE PROCESSING FAILED: ' + e.message);
    }
  }

  // ---------------------------------------------------------------- skins studio

  builtinSkinsDir() {
    const packaged = path.join(__dirname, '..', 'assets', 'skins');
    if (U.exists(path.join(packaged, 'catalog.json'))) return packaged;
    const dev = path.join(__dirname, '..', 'src', 'assets', 'skins');
    if (U.exists(path.join(dev, 'catalog.json'))) return dev;
    return packaged;
  }

  readBuiltinSkins() {
    const dir = this.builtinSkinsDir();
    try {
      const arr = JSON.parse(fs.readFileSync(path.join(dir, 'catalog.json'), 'utf8'));
      return Array.isArray(arr) ? arr.map(s => Object.assign({}, s, { source: 'builtin' })) : [];
    } catch (e) { return []; }
  }

  resolveSkinEntry(id) {
    if (!id) return null;
    const custom = (this.config.customSkins || []).find(s => s && s.id === id);
    if (custom) {
      const fp = path.join(this.skinsDir, path.basename(custom.file || ''));
      if (U.exists(fp)) return { entry: Object.assign({}, custom, { source: 'custom' }), filePath: fp };
    }
    const builtin = this.readBuiltinSkins().find(s => s && s.id === id);
    if (builtin) {
      const fp = path.join(this.builtinSkinsDir(), path.basename(builtin.file || ''));
      if (U.exists(fp)) return { entry: builtin, filePath: fp };
    }
    return null;
  }

  getSkinsPayload() {
    const builtins = this.readBuiltinSkins().map(s => {
      let dataUrl = '';
      try {
        const fp = path.join(this.builtinSkinsDir(), path.basename(s.file));
        dataUrl = 'data:image/png;base64,' + fs.readFileSync(fp).toString('base64');
      } catch (e) { /* ignore */ }
      return { id: s.id, name: s.name, category: s.category, variant: s.variant || 'classic', accent: s.accent || '#E11D48', source: 'builtin', dataUrl };
    }).filter(s => !!s.dataUrl);

    const customs = (this.config.customSkins || []).map(s => {
      let dataUrl = '';
      try {
        const fp = path.join(this.skinsDir, path.basename(s.file));
        if (U.exists(fp)) dataUrl = 'data:image/png;base64,' + fs.readFileSync(fp).toString('base64');
      } catch (e) { /* ignore */ }
      return { id: s.id, name: s.name, category: 'CUSTOM', variant: s.variant === 'slim' ? 'slim' : 'classic', accent: '#FF6B7A', source: 'custom', dataUrl };
    }).filter(s => !!s.dataUrl);

    const acc = this.currentAccount();
    return {
      rev: this.skinRev,
      active: Object.assign({ id: 'ryzone-pro', source: 'builtin', name: 'RyZone Pro', variant: 'classic' }, this.config.skin || {}),
      accountType: acc ? acc.type : 'none',
      accountName: acc ? acc.name : '',
      vipCapeUnlocked: !!this.config.vipCapeUnlocked,
      vipCapeEquipped: !!this.config.vipCapeEquipped,
      discordUrl: DISCORD_INVITE_URL,
      builtins,
      customs
    };
  }

  async importSkin(filePath) {
    const fail = (msg) => {
      this.skinMsg = msg;
      this.log('Skin import rejected: ' + msg);
      this.emitFx('error', 'SKIN REJECTED', false);
      this.emit();
      return { ok: false, message: msg };
    };
    const rawPath = String(filePath || '').trim();
    if (!rawPath || !U.exists(rawPath)) return fail('FILE NOT FOUND');
    let stat;
    try { stat = fs.statSync(rawPath); } catch (e) { return fail('COULD NOT READ FILE'); }
    if (!stat.isFile()) return fail('SELECTED PATH IS NOT A FILE');
    if (stat.size < 100) return fail('FILE IS TOO SMALL TO BE A VALID SKIN PNG');
    if (stat.size > 5 * 1024 * 1024) return fail('SKIN PNG MUST BE UNDER 5 MB');
    let buf;
    try { buf = fs.readFileSync(rawPath); } catch (e) { return fail('COULD NOT READ FILE'); }
    if (sniffImage(buf) !== 'png') return fail('ONLY PNG SKIN FILES ARE SUPPORTED');
    // Check PNG IHDR dimensions directly (also works when imageTools is absent in unit tests)
    let w = 0, h = 0;
    if (buf.length >= 24 && buf.toString('ascii', 12, 16) === 'IHDR') {
      w = buf.readUInt32BE(16);
      h = buf.readUInt32BE(20);
    }
    let cleanBuf = buf;
    if (this.imageTools && this.imageTools.decode) {
      const dec = this.imageTools.decode(buf);
      if (!dec) return fail('CORRUPTED OR UNREADABLE PNG FILE');
      w = dec.width; h = dec.height;
      // Re-encode through nativeImage to strip metadata safely
      try {
        if (w === 64 && h === 64) cleanBuf = dec.img.toPNG();
        else if (w === 64 && h === 32) {
          // Legacy 64x32 skin: keep valid clean PNG buffer (Minecraft supports both 64x32 and 64x64)
          cleanBuf = dec.img.toPNG();
        }
      } catch (e) { /* keep verified buf */ }
    }
    if (!((w === 64 && h === 64) || (w === 64 && h === 32))) {
      return fail('MINECRAFT SKINS MUST BE 64x64 (OR LEGACY 64x32) PNG — GOT ' + w + 'x' + h);
    }
    U.ensureDir(this.skinsDir);
    const ts = Date.now();
    const id = 'custom-' + ts;
    const baseName = path.basename(rawPath, path.extname(rawPath)).replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 22) || 'Custom Skin';
    const fileName = id + '.png';
    fs.writeFileSync(path.join(this.skinsDir, fileName), cleanBuf);
    const skinEntry = { id, name: baseName, file: fileName, variant: 'classic', source: 'custom', addedAt: ts };
    this.config.customSkins = [skinEntry].concat((this.config.customSkins || []).slice(0, 29));
    this.saveConfig();
    this.skinRev++;
    this.skinMsg = 'Imported "' + baseName + '" (' + w + 'x' + h + ')';
    this.log('Imported custom skin: ' + baseName + ' (' + w + 'x' + h + ')');
    this.emitFx('skin-applied', 'IMPORTED: ' + baseName, true);
    this.emit();
    return {
      ok: true,
      message: this.skinMsg,
      skin: { id, name: baseName, category: 'CUSTOM', variant: 'classic', accent: '#FF6B7A', source: 'custom', dataUrl: 'data:image/png;base64,' + cleanBuf.toString('base64') }
    };
  }

  deleteCustomSkin(id) {
    id = String(id || '').trim();
    const idx = (this.config.customSkins || []).findIndex(s => s && s.id === id);
    if (idx < 0) return { ok: false, message: 'Custom skin not found' };
    const removed = this.config.customSkins.splice(idx, 1)[0];
    try { U.rmrf(path.join(this.skinsDir, path.basename(removed.file || ''))); } catch (e) { /* ignore */ }
    if (this.config.skin && this.config.skin.id === id) {
      this.config.skin = { id: 'ryzone-pro', source: 'builtin', name: 'RyZone Pro', file: 'ryzone-pro.png', variant: 'classic' };
    }
    this.saveConfig();
    this.skinRev++;
    this.skinMsg = 'Removed custom skin "' + removed.name + '"';
    this.emitFx('removed', removed.name, true);
    this.emit();
    return { ok: true, message: this.skinMsg };
  }

  syncOfflineSkin(skinObj, username) {
    const resolved = this.resolveSkinEntry(skinObj && skinObj.id);
    if (!resolved) throw new Error('Skin file missing');
    const pngBuf = fs.readFileSync(resolved.filePath);
    const dir = this.packsDir();
    U.ensureDir(dir);
    const zip = new AdmZip();
    const meta = {
      pack: {
        pack_format: 34,
        supported_formats: [15, 99],
        min_format: 15,
        max_format: 99,
        description: 'RyZone Skin: ' + (resolved.entry.name || 'Custom')
      }
    };
    zip.addFile('pack.mcmeta', Buffer.from(JSON.stringify(meta, null, 2)));
    zip.addFile('pack.png', pngBuf);
    // Legacy & modern default player textures so the offline skin shows on ANY Minecraft version
    zip.addFile('assets/minecraft/textures/entity/steve.png', pngBuf);
    zip.addFile('assets/minecraft/textures/entity/alex.png', pngBuf);
    for (const defName of DEFAULT_SKIN_NAMES) {
      zip.addFile('assets/minecraft/textures/entity/player/wide/' + defName + '.png', pngBuf);
      zip.addFile('assets/minecraft/textures/entity/player/slim/' + defName + '.png', pngBuf);
    }
    zip.writeZip(path.join(dir, SKIN_PACK_FILE));
    this.setResourcePackOption(SKIN_PACK_FILE, true);
    // Also place into CustomSkinLoader LocalSkin folder if users install OfflineSkins / CustomSkinLoader
    if (username) {
      const safeName = String(username).replace(/[^a-zA-Z0-9_]/g, '');
      if (safeName) {
        const cslDir = path.join(this.gameDir, 'CustomSkinLoader', 'LocalSkin', 'skins');
        U.ensureDir(cslDir);
        fs.writeFileSync(path.join(cslDir, safeName + '.png'), pngBuf);
      }
    }
    this.log('Offline skin pack synced: ' + resolved.entry.name + ' (' + SKIN_PACK_FILE + ')');
  }

  async uploadMsSkin(acc, pngBuf, variant) {
    if (!acc || acc.type !== 'ms') throw new Error('Not a Microsoft account');
    if (!acc.accessToken || Date.now() >= (acc.expiresAt || 0) - 60000) {
      await this.refreshMsAccount(acc);
    }
    const form = new FormData();
    form.append('variant', variant === 'slim' ? 'slim' : 'classic');
    form.append('file', new Blob([pngBuf], { type: 'image/png' }), 'skin.png');
    const res = await fetch(MS_SKIN_UPLOAD_URL, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + acc.accessToken },
      body: form
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error('Mojang skin upload failed (HTTP ' + res.status + '): ' + body.slice(0, 120));
    }
    this.log('Uploaded skin to Microsoft/Mojang profile for ' + acc.name + ' (' + variant + ')');
  }

  async applySkin(opts) {
    let id = '', variant = '';
    if (typeof opts === 'string') {
      try { const p = JSON.parse(opts); id = p.id; variant = p.variant; } catch (e) { id = opts; }
    } else if (opts && typeof opts === 'object') {
      id = opts.id; variant = opts.variant;
    }
    const resolved = this.resolveSkinEntry(id || (this.config.skin && this.config.skin.id));
    if (!resolved) {
      this.emitFx('error', 'SKIN NOT FOUND', false);
      return { ok: false, message: 'Skin not found' };
    }
    const useVariant = variant === 'slim' ? 'slim' : (variant === 'classic' ? 'classic' : (resolved.entry.variant === 'slim' ? 'slim' : 'classic'));
    const saved = {
      id: resolved.entry.id,
      source: resolved.entry.source,
      name: resolved.entry.name,
      file: resolved.entry.file,
      variant: useVariant
    };
    const pngBuf = fs.readFileSync(resolved.filePath);
    const acc = this.currentAccount();
    try {
      if (acc && acc.type === 'ms') {
        await this.uploadMsSkin(acc, pngBuf, useVariant);
        this.skinMsg = 'Uploaded "' + saved.name + '" to your Microsoft account!';
      } else {
        this.syncOfflineSkin(saved, acc ? acc.name : '');
        this.skinMsg = 'Applied "' + saved.name + '" for offline play (RyZoneSkin.zip enabled)!';
      }
      this.config.skin = saved;
      this.saveConfig();
      this.skinRev++;
      this.emitFx('skin-applied', saved.name, true);
      this.emit();
      return { ok: true, message: this.skinMsg, skin: saved, mode: (acc && acc.type === 'ms') ? 'ms' : 'offline' };
    } catch (e) {
      this.skinMsg = 'Skin error: ' + e.message;
      this.log('Apply skin failed: ' + e.message);
      this.emitFx('error', 'SKIN FAILED', false);
      this.emit();
      return { ok: false, message: e.message };
    }
  }

  resetSkin() {
    try {
      const p = path.join(this.packsDir(), SKIN_PACK_FILE);
      if (U.exists(p)) U.rmrf(p);
      this.setResourcePackOption(SKIN_PACK_FILE, false);
    } catch (e) { /* ignore */ }
    this.config.skin = { id: 'ryzone-pro', source: 'builtin', name: 'RyZone Pro', file: 'ryzone-pro.png', variant: 'classic' };
    this.saveConfig();
    this.skinRev++;
    this.skinMsg = 'Offline skin pack removed — default Minecraft skin restored.';
    this.emitFx('removed', 'Default Skin', true);
    this.emit();
    return { ok: true, message: this.skinMsg };
  }

  ryzoneClientJarPath() {
    const packaged = path.join(__dirname, '..', 'assets', 'client', 'ryzone-client-1.0.0.jar');
    if (U.exists(packaged)) return packaged;
    const dev = path.join(__dirname, '..', 'src', 'assets', 'client', 'ryzone-client-1.0.0.jar');
    if (U.exists(dev)) return dev;
    return packaged;
  }

  syncRyZoneClientMod(mcVersion) {
    if (!mcVersion || !/^26\.([3-9]|\d{2,})(\.|$)/.test(mcVersion)) return false;
    const srcJar = this.ryzoneClientJarPath();
    if (!U.exists(srcJar)) return false;
    const modsDir = path.join(this.gameDir, 'mods');
    if (!U.exists(modsDir)) return false;
    const files = fs.readdirSync(modsDir);
    // Only sync if Fabric API is present (avoids crashing a bare Fabric install)
    if (!files.some(f => /^fabric-api-.*\.jar$/i.test(f))) return false;
    const destJar = path.join(modsDir, 'ryzone-client-1.0.0.jar');
    const srcSize = fs.statSync(srcJar).size;
    if (!U.exists(destJar) || fs.statSync(destJar).size !== srcSize) {
      fs.copyFileSync(srcJar, destJar);
      this.log('Installed RyZone Client in-game UI mod for ' + mcVersion);
    }
    // Sync accent color index with active launcher theme if config doesn't exist yet
    const cfgPath = path.join(this.gameDir, 'config', 'ryzone-client.json');
    const themeMap = { red: 0, ocean: 1, emerald: 2, violet: 3, sunset: 4, candy: 5 };
    if (!U.exists(cfgPath)) {
      U.ensureDir(path.dirname(cfgPath));
      const idx = themeMap[this.config.theme] != null ? themeMap[this.config.theme] : 0;
      fs.writeFileSync(cfgPath, JSON.stringify({
        customTitleScreen: true,
        customPauseScreen: true,
        showWatermark: true,
        showFps: true,
        showCoords: true,
        showKeystrokes: true,
        showClock: true,
        showArmor: true,
        showRam: false,
        cleanCrosshair: true,
        accentIndex: idx
      }, null, 2));
    }
    return true;
  }

  vipCapePngPath() {
    const packaged = path.join(__dirname, '..', 'assets', 'capes', 'ryzone-vip-cape.png');
    if (U.exists(packaged)) return packaged;
    return path.join(__dirname, '..', 'src', 'assets', 'capes', 'ryzone-vip-cape.png');
  }

  syncVipCape(username) {
    if (!this.config.vipCapeEquipped) return false;
    const src = this.vipCapePngPath();
    if (!U.exists(src)) return false;
    const capeBuf = fs.readFileSync(src);
    const safeName = String(username || 'Player').replace(/[^a-zA-Z0-9_]/g, '') || 'Player';
    const cslDir = path.join(this.gameDir, 'CustomSkinLoader', 'LocalSkin', 'capes');
    U.ensureDir(cslDir);
    fs.writeFileSync(path.join(cslDir, safeName + '.png'), capeBuf);
    this.log('VIP Discord Cape synced for ' + safeName);
    return true;
  }

  openDiscord() {
    try { this.openExternal(DISCORD_INVITE_URL); } catch (e) { /* ignore */ }
    if (!this.config.vipCapeUnlocked) {
      this.config.vipCapeUnlocked = true;
      this.config.vipCapeEquipped = true;
      this.saveConfig();
      const acc = this.currentAccount();
      try { this.syncVipCape(acc ? acc.name : ''); } catch (e) { /* ignore */ }
      this.skinRev++;
      this.emitFx('vip-unlocked', 'Discord opened - Cape equipped!', true);
      this.emit();
    }
    return { ok: true, url: DISCORD_INVITE_URL, vipCapeUnlocked: true, vipCapeEquipped: !!this.config.vipCapeEquipped };
  }

  toggleVipCape() {
    if (!this.config.vipCapeUnlocked) return this.openDiscord();
    this.config.vipCapeEquipped = !this.config.vipCapeEquipped;
    this.saveConfig();
    const acc = this.currentAccount();
    const safeName = String((acc && acc.name) || 'Player').replace(/[^a-zA-Z0-9_]/g, '') || 'Player';
    const capeFile = path.join(this.gameDir, 'CustomSkinLoader', 'LocalSkin', 'capes', safeName + '.png');
    if (this.config.vipCapeEquipped) {
      try { this.syncVipCape(safeName); } catch (e) { /* ignore */ }
      this.emitFx('vip-cape', 'VIP Discord Cape equipped!', true);
    } else {
      try { if (U.exists(capeFile)) fs.unlinkSync(capeFile); } catch (e) { /* ignore */ }
      this.emitFx('removed', 'VIP Cape Off', true);
    }
    this.skinRev++;
    this.emit();
    return { ok: true, vipCapeUnlocked: true, vipCapeEquipped: !!this.config.vipCapeEquipped };
  }

  openFolder(dir) {
    try { U.ensureDir(dir); } catch (e) { /* ignore */ }
    try { this.openFolderCb(dir); } catch (e) { this.log('Could not open folder: ' + e.message); }
  }

  async handle(method, a, b) {
    method = String(method || '');
    a = a == null ? '' : String(a);
    b = b == null ? '' : String(b);
    switch (method) {
      case 'sync': this.emit(); return;
      case 'init': return this.init();
      case 'openHome': this.currentScreen = 'home'; this.emit(); return;
      case 'openVersions':
        this.currentScreen = 'versions';
        this.ver = { filter: 'all', query: '', page: 0 };
        this.emit();
        return;
      case 'verFilter':
        this.ver.filter = ['all', 'release', 'snapshot', 'old'].indexOf(a) >= 0 ? a : 'all';
        this.ver.page = 0;
        this.emit();
        return;
      case 'verSearch':
        this.ver.query = a.trim();
        this.ver.page = 0;
        this.emit();
        return;
      case 'verPage': {
        const pages = Math.max(1, Math.ceil(this.filteredVersions().length / 7));
        this.ver.page = Math.max(0, Math.min(pages - 1, this.ver.page + (parseInt(a, 10) || 0)));
        this.emit();
        return;
      }
      case 'verSelect': this.currentScreen = 'versions'; return this.selectVersion(a);
      case 'openMods': this.currentScreen = 'mods'; return this.openMods();
      case 'modSearch': return this.modSearch(a);
      case 'modInstall': return this.modInstall(a);
      case 'modFpsPack': return this.modFpsPack();
      case 'modClear': return this.modClear();
      case 'modOpenFolder': this.openFolder(path.join(this.gameDir, 'mods')); return;
      case 'openPacks': this.currentScreen = 'packs'; return this.openPacks();
      case 'packSearch': return this.packSearch(a);
      case 'packBrowse': return this.packBrowse();
      case 'packInstalled': this.packInstalled(); return;
      case 'packInstall': return this.packInstall(a);
      case 'packRemove': return this.packRemove(a);
      case 'packOpenFolder': this.openFolder(this.packsDir()); return;
      case 'openSettings':
        this.currentScreen = 'settings';
        this.emit();
        return;
      case 'openAppearance': this.openAppearance(); return;
      case 'setTheme': this.setTheme(a); return;
      case 'setBgStrength': this.setBgStrength(a); return;
      case 'clearBg': this.clearBg(); return;
      case 'clearIcon': this.clearIcon(); return;
      case 'importImage': return this.importImage(a, b);
      case 'applySkin': return this.applySkin(a);
      case 'deleteCustomSkin': return this.deleteCustomSkin(a);
      case 'resetSkin': return this.resetSkin();
      case 'openDiscord': return this.openDiscord();
      case 'toggleVipCape': return this.toggleVipCape();
      case 'openConsole':
        this.currentScreen = 'console';
        this.emit();
        return;
      case 'openAccounts':
        this.currentScreen = 'accounts';
        // Clear a finished sign-in so the login screen is not immediately bounced
        // back to Accounts when the user starts a new sign-in.
        if (this.login && this.login.state === 'success') {
          this.login = { state: 'idle', code: '--------', url: 'https://www.microsoft.com/link', msg: '' };
        }
        this.emit();
        return;
      case 'ramDelta': this.changeRam(parseInt(a, 10) || 0); return;
      case 'togglePreset': this.togglePreset(); return;
      case 'openGameFolder': this.openFolder(this.rootDir); return;
      case 'accountOffline': this.addOfflineAccount(a); return;
      case 'accountSelect': this.selectAccount(parseInt(a, 10)); return;
      case 'accountMsStart': this.currentScreen = 'login'; return this.startMsLogin();
      case 'accountMsCancel': this.currentScreen = 'accounts'; this.cancelMsLogin(false); return;
      case 'loginOpen':
        if (/^https:\/\//.test(this.login.url || '')) { try { this.openExternal(this.login.url); } catch (e) { /* ignore */ } }
        return;
      case 'launch': return this.launch();
      case 'dismissUpdate': this.dismissUpdate(); return;
      case 'openUpdate': this.openUpdate(); return;
      case 'checkUpdate': return this.checkForUpdates();
      case 'openUrl':
        if (/^https:\/\//.test(a)) { try { this.openExternal(a); } catch (e) { /* ignore */ } }
        return;
      default:
        this.log('Unknown launcher method: ' + method);
    }
  }
}

function opts_gameDir(engine) {
  return adoptDir(engine.appDataDir, '.aylauncher', '.ryzone');
}

// Renames a data folder from an older launcher name, or merges its contents into the
// new folder when the destination already exists (e.g. Electron created its cache there
// first). Entries that already exist at the destination are never overwritten, and if
// anything fails the old folder is used as-is so no data is ever lost.
function adoptDir(appDataDir, oldName, newName) {
  const oldPath = path.join(appDataDir, oldName);
  const newPath = path.join(appDataDir, newName);
  try {
    if (!fs.existsSync(oldPath)) return newPath;
    mergeMove(oldPath, newPath);
    return fs.existsSync(newPath) ? newPath : oldPath;
  } catch (e) {
    return fs.existsSync(newPath) ? newPath : oldPath;
  }
}

function mergeMove(from, to) {
  if (!fs.existsSync(to)) {
    try { fs.renameSync(from, to); return; } catch (e) { /* merge below */ }
  }
  let src, dst;
  try { src = fs.lstatSync(from); dst = fs.lstatSync(to); } catch (e) { return; }
  if (!src.isDirectory() || !dst.isDirectory()) return;
  let names = [];
  try { names = fs.readdirSync(from); } catch (e) { return; }
  for (const name of names) mergeMove(path.join(from, name), path.join(to, name));
  try { if (!fs.readdirSync(from).length) fs.rmdirSync(from); } catch (e) { /* ignore */ }
}

function createEngine(opts) { return new Engine(opts); }

// Raster image signatures accepted for custom backgrounds/icons (PNG and JPEG only:
// these are the formats Electron's native image decoder is guaranteed to read, and
// neither can carry scripts the way SVG or HTML can).
function sniffImage(buf) {
  if (!buf || buf.length < 16) return '';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47 &&
      buf[4] === 0x0D && buf[5] === 0x0A && buf[6] === 0x1A && buf[7] === 0x0A) return 'png';
  if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'jpg';
  return '';
}

const IMAGE_NAME_BLOCKLIST = ['porn', 'xxx', 'nsfw', 'nude', 'naked', 'hentai', 'boob', 'nsfl', 'gore', 'fetish', 'onlyfans', 'sex'];
function scanFileName(base) {
  const words = String(base || '').toLowerCase().replace(/\.[a-z0-9]+$/i, '').split(/[^a-z0-9]+/);
  for (const w of words) {
    if (IMAGE_NAME_BLOCKLIST.indexOf(w) >= 0) return { ok: false, reason: 'FILE NAME LOOKS INAPPROPRIATE - PICK A DIFFERENT PICTURE' };
  }
  return { ok: true };
}

// ICO container with PNG-compressed images (multi-size Windows icon).
function icoFromPngs(pngs) {
  const count = pngs.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const entries = [];
  let offset = 6 + 16 * count;
  for (const p of pngs) {
    const e = Buffer.alloc(16);
    e.writeUInt8(p.size >= 256 ? 0 : p.size, 0);
    e.writeUInt8(p.size >= 256 ? 0 : p.size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(p.data.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += p.data.length;
  }
  return Buffer.concat([header, ...entries, ...pngs.map(p => p.data)]);
}

function isNewerVersion(latest, current) {
  const pa = String(latest || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(current || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i++) {
    const a = pa[i] || 0, b = pb[i] || 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return false;
}

module.exports = { Engine, createEngine, offlineUuid, center, AIKAR_FLAGS, FPS_PACK, FPS_PACK_VERSION, LOWEND_OPTIONS, LOWEND_WINDOW, sniffImage, scanFileName, isNewerVersion, APP_VERSION, LIST_LIMIT };
