'use strict';
// Pure helpers for Minecraft version manifests: rules, inheritance, argument building.

const DEFAULT_FEATURES = {
  is_demo_user: false,
  has_custom_resolution: false,
  has_quick_plays_support: false,
  is_quick_play_singleplayer: false,
  is_quick_play_multiplayer: false,
  is_quick_play_realms: false,
  has_gesture_support: false,
  has_voice_support: false
};

const CURRENT_OS = { name: 'windows', arch: 'amd64', version: '10.0' };

function ruleMatches(rule, features) {
  if (rule.os) {
    const o = rule.os;
    if (o.name && o.name !== CURRENT_OS.name) return false;
    if (o.arch && !['amd64', 'x64', 'x86_64'].includes(o.arch)) return false;
    if (o.version) {
      try {
        if (!new RegExp(o.version).test(CURRENT_OS.version)) return false;
      } catch (e) { return false; }
    }
  }
  if (rule.features) {
    for (const key of Object.keys(rule.features)) {
      if (Boolean(features[key]) !== Boolean(rule.features[key])) return false;
    }
  }
  return true;
}

function rulesAllow(rules, features) {
  if (!rules || !rules.length) return true;
  const f = Object.assign({}, DEFAULT_FEATURES, features || {});
  let allow = false;
  for (const rule of rules) {
    if (ruleMatches(rule, f)) allow = rule.action === 'allow';
  }
  return allow;
}

// "group:artifact:version[:classifier][@ext]" -> relative maven path
function mavenPath(name) {
  let ext = 'jar';
  let n = String(name);
  const at = n.indexOf('@');
  if (at >= 0) { ext = n.slice(at + 1); n = n.slice(0, at); }
  const parts = n.split(':');
  const group = parts[0], artifact = parts[1], version = parts[2], classifier = parts[3];
  const file = artifact + '-' + version + (classifier ? '-' + classifier : '') + '.' + ext;
  return group.replace(/\./g, '/') + '/' + artifact + '/' + version + '/' + file;
}

function libKey(name) {
  let n = String(name || '');
  const at = n.indexOf('@');
  if (at >= 0) n = n.slice(0, at);
  const p = n.split(':');
  return p[0] + ':' + p[1] + ':' + (p[3] || '');
}

function flattenArgList(list, features) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const entry of list) {
    if (typeof entry === 'string') { out.push(entry); continue; }
    if (!entry || typeof entry !== 'object') continue;
    if (entry.rules && !rulesAllow(entry.rules, features)) continue;
    const v = entry.value;
    if (Array.isArray(v)) { for (const x of v) out.push(x); } else if (v != null) out.push(v);
  }
  return out;
}

// Merge a child version JSON (e.g. Fabric profile) onto its parent.
function mergeVersions(parent, child) {
  const merged = Object.assign({}, parent, child);
  merged.id = child.id || parent.id;
  merged.type = child.type || parent.type;
  merged.mainClass = child.mainClass || parent.mainClass;
  merged.assetIndex = child.assetIndex || parent.assetIndex;
  merged.assets = child.assets || parent.assets;
  merged.downloads = child.downloads || parent.downloads;
  merged.javaVersion = child.javaVersion || parent.javaVersion;
  merged._jarId = parent._jarId || parent.id;

  const libs = (parent.libraries || []).slice();
  const childLibs = child.libraries || [];
  for (const lib of childLibs) {
    const key = libKey(lib.name);
    for (let i = libs.length - 1; i >= 0; i--) {
      if (libKey(libs[i].name) === key) libs.splice(i, 1);
    }
  }
  merged.libraries = libs.concat(childLibs);

  if (parent.arguments || child.arguments) {
    const pj = (parent.arguments && parent.arguments.jvm) || [];
    const pg = (parent.arguments && parent.arguments.game) || [];
    const cj = (child.arguments && child.arguments.jvm) || [];
    const cg = (child.arguments && child.arguments.game) || [];
    merged.arguments = { jvm: pj.concat(cj), game: pg.concat(cg) };
    merged.minecraftArguments = child.minecraftArguments || undefined;
  }
  return merged;
}

function substitute(str, vars) {
  return String(str).replace(/\$\{([a-zA-Z0-9_]+)\}/g, (m, name) => (name in vars ? vars[name] : m));
}

// Build the full argument array passed to the java executable.
function buildLaunchArgs(merged, c) {
  const features = Object.assign({}, DEFAULT_FEATURES, c.features || {});
  const vars = {
    auth_player_name: c.playerName,
    auth_session: 'token:' + c.accessToken + ':' + c.uuid,
    auth_access_token: c.accessToken,
    auth_uuid: c.uuid,
    auth_xuid: c.xuid || '0',
    clientid: c.clientId || '0',
    user_type: c.userType,
    version_name: c.versionName || merged.id,
    version_type: merged.type || 'release',
    game_directory: c.gameDir,
    assets_root: c.assetsDir,
    game_assets: c.virtualAssetsDir || c.assetsDir,
    assets_index_name: c.assetIndexId,
    natives_directory: c.nativesDir,
    launcher_name: 'RyZoneLauncher',
    launcher_version: '2.0.0',
    classpath: c.classpath,
    classpath_separator: ';',
    library_directory: c.librariesDir,
    user_properties: '{}',
    resolution_width: String(c.resolution_width || '854'),
    resolution_height: String(c.resolution_height || '480')
  };
  vars.auth_player_uuid = c.uuid;

  const jvmRaw = merged.arguments ? flattenArgList(merged.arguments.jvm, features) : [];
  const jvmArgs = jvmRaw.map(a => substitute(a, vars));
  if (!jvmRaw.some(a => a.indexOf('${natives_directory}') >= 0)) {
    jvmArgs.unshift('-Djava.library.path=' + c.nativesDir);
  }
  if (!jvmRaw.some(a => a.indexOf('${classpath}') >= 0)) {
    jvmArgs.push('-cp', c.classpath);
  }

  let gameRaw;
  if (merged.arguments && Array.isArray(merged.arguments.game) && merged.arguments.game.length) {
    gameRaw = flattenArgList(merged.arguments.game, features);
  } else {
    gameRaw = String(merged.minecraftArguments || '').split(/\s+/).filter(Boolean);
  }
  const gameArgs = gameRaw.map(a => substitute(a, vars));

  return (c.jvmPrefix || []).concat(jvmArgs, [
    '-Dminecraft.launcher.brand=RyZoneLauncher',
    '-Dminecraft.launcher.version=2.0.0'
  ], [merged.mainClass], gameArgs);
}

module.exports = {
  DEFAULT_FEATURES, rulesAllow, mavenPath, libKey, flattenArgList,
  mergeVersions, substitute, buildLaunchArgs
};
