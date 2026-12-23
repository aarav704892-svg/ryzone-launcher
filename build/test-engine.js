// CLI harness to exercise the launcher engine without Electron.
// usage: node test-engine.js basic | mods <version> | launch <version> [name] [keepSeconds]
const path = require('path');
const fs = require('fs');
const { createEngine } = require('../src/engine/engine.js');

const mode = process.argv[2] || 'basic';
const dataDir = process.env.AY_TEST_DATA || path.join(__dirname, 'tmp-engine-data');
if (process.env.AY_TEST_FRESH === '1') { try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) {} }
fs.mkdirSync(dataDir, { recursive: true });

let lastView = {};
let viewCount = 0;
const engine = createEngine({
  appDataDir: dataDir,
  sendState: (v) => { lastView = v; viewCount++; },
  openExternal: (u) => console.log('[openExternal]', u),
  openFolder: (d) => console.log('[openFolder]', d),
  totalMem: 8 * 1024 * 1024 * 1024
});

function show(label) {
  console.log('\n--- ' + label + ' ---');
  for (const k of ['status', 'progress', 'progressShow', 'playState', 'playLabel', 'playHint', 'accountName', 'accountType', 'mcVersion', 'mcTypeText', 'modeInfo', 'javaHomeVal', 'javaSettings', 'verInfo', 'modsInfo', 'modsTitle', 'modMsg', 'accMsg', 'loginCode', 'loginUrl', 'loginState', 'loginMsg']) {
    console.log('  ' + k + ' = ' + JSON.stringify(lastView[k]));
  }
  for (let i = 1; i <= 7; i++) if (lastView['verRow' + i]) console.log('  ver' + i + ': ' + lastView['verRow' + i] + '   [' + lastView['verId' + i] + ']');
  for (let i = 1; i <= 5; i++) if (lastView['modName' + i]) console.log('  mod' + i + ': ' + lastView['modName' + i] + ' | ' + lastView['modMeta' + i] + ' [' + lastView['modId' + i] + ']');
  for (let i = 1; i <= 5; i++) if (lastView['accRow' + i]) console.log('  acc' + i + ': ' + lastView['accRow' + i] + ' ' + lastView['accSel' + i]);
  console.log('  log tail: ' + (lastView.logText || '').split('\n').slice(-4).join(' / '));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const t0 = Date.now();
  await engine.handle('init', '', '');
  console.log('init took', Date.now() - t0, 'ms, emits:', viewCount);
  show('after init');

  if (mode === 'basic') {
    await engine.handle('verFilter', 'snapshot', '');
    show('filter snapshot');
    await engine.handle('verPage', '1', '');
    console.log('page2 first row:', lastView.verRow1);
    await engine.handle('verFilter', 'old', '');
    console.log('old filter:', lastView.verInfo, '|', lastView.verRow1, '|', lastView.verRow2);
    await engine.handle('verSearch', '1.12', '');
    console.log('search 1.12:', lastView.verInfo, '|', lastView.verRow1);
    await engine.handle('verSearch', '', '');
    await engine.handle('verFilter', 'all', '');
    await engine.handle('verPage', '0', '');
    // pick a specific older version
    await engine.handle('verSelect', '1.20.1', '');
    show('after verSelect 1.20.1');
    await engine.handle('accountOffline', 'Steve', '');
    show('after offline account');
    await engine.handle('accountOffline', 'ab', '');
    show('after invalid account');
    await engine.handle('ramDelta', '1', '');
    await engine.handle('ramDelta', '-1', '');
    console.log('ram after +-:', lastView.ramInfo);
    await engine.handle('togglePreset', '', '');
    console.log('preset:', lastView.presetText);
    await engine.handle('togglePreset', '', '');
    await engine.handle('openMods', '', '');
    show('after openMods');
    console.log('logText:\n' + (lastView.logText || ''));
  } else if (mode === 'mods') {
    const version = process.argv[3] || '1.20.1';
    await engine.handle('verSelect', version, '');
    await engine.handle('openMods', '', '');
    show('openMods ' + version);
    console.log('logText:\n' + (lastView.logText || ''));
  } else if (mode === 'fps') {
    const version = process.argv[3] || '1.20.1';
    await engine.handle('verSelect', version, '');
    await engine.handle('openMods', '', '');
    await engine.handle('modFpsPack', '', '');
    show('after modFpsPack ' + version);
    console.log('logText:\n' + (lastView.logText || ''));
    console.log('mods dir:', fs.existsSync(path.join(engine.gameDir, 'mods')) ? fs.readdirSync(path.join(engine.gameDir, 'mods')) : 'none');
  } else if (mode === 'launch') {
    const version = process.argv[3] || '1.21.4';
    const name = process.argv[4] || 'TestPlayer';
    const keep = parseInt(process.argv[5] || '12', 10);
    await engine.handle('verSelect', version, '');
    await engine.handle('accountOffline', name, '');
    const t1 = Date.now();
    const p = engine.handle('launch', '', '');
    await p;
    console.log('launch() resolved after', Date.now() - t1, 'ms; launchState=' + engine.launchState);
    if (engine.gameProc) {
      console.log('game pid', engine.gameProc.pid, '- waiting', keep, 's');
      for (let i = 0; i < keep; i++) { await sleep(1000); if (!engine.gameProc) break; }
      if (engine.gameProc) { console.log('still running after wait; killing'); try { engine.gameProc.kill(); } catch (e) {} await sleep(1500); }
    }
    show('after launch test');
    console.log('logText:\n' + (lastView.logText || ''));
  } else if (mode === 'ms') {
    await engine.handle('accountMsStart', '', '');
    await sleep(3000);
    show('after ms start');
    await engine.handle('accountMsCancel', '', '');
    show('after ms cancel');
  }
  await sleep(300);
  process.exit(0);
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
