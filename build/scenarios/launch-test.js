// Exercises: version search + select (1.20.1), mods screen, mod search + install via "+ ADD",
// home screen stats, and PLAY (launch Fabric + FPS mods + game) through the Scratch UI.
const { execSync } = require('child_process');
module.exports = async ({ evaluate, click, typeText, shot, sleep }) => {
  const safe = async (expr, dflt) => { try { return await evaluate(expr); } catch (e) { return dflt; } };
  const vars = async () => JSON.parse(await safe(`(() => {
    const s = vm.runtime.getTargetForStage();
    const o = {}; for (const k of Object.keys(s.variables)) o[k] = s.variables[k].value;
    return JSON.stringify({ screen: o.v_screen, rev: o.v_rev, asking: o.v_asking, backdrop: s.getCostumes()[s.currentCostume].name });
  })()`, '{"screen":"?","rev":"?"}'));
  const ext = async (key) => safe(`(() => window.__extState ? String(window.__extState[${JSON.stringify(key)}] == null ? '' : window.__extState[${JSON.stringify(key)}]) : '')()`, '');
  const waitScreen = async (name, timeout = 15000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) { const v = await vars(); if (v.screen === name) return true; await sleep(250); }
    console.log('!! screen wait timeout', name, JSON.stringify(await vars()));
    return false;
  };
  const waitRev = async (delta, timeout = 20000) => {
    const s0 = Number(await safe(`vm.runtime.getTargetForStage().variables.v_rev.value`, -1));
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const s1 = Number(await safe(`vm.runtime.getTargetForStage().variables.v_rev.value`, -1));
      if (s1 >= s0 + delta) return s1;
      await sleep(250);
    }
    return -1;
  };
  const ask = async (text) => { await sleep(600); await typeText(text); await click(1240, 676, 500); };

  await sleep(6000);
  // wait for project start (rev != -1)
  for (let i = 0; i < 60; i++) { const v = await vars(); if (v.rev !== '-1' && v.rev !== '?') break; await sleep(400); }
  await sleep(1200);
  console.log('ready', JSON.stringify(await vars()));

  // ---- versions: search 1.20.1 and select it
  await click(120, 180, 1200);
  await waitScreen('versions');
  await click(1128, 179, 1000);
  await ask('1.20.1');
  await sleep(1200);
  await shot('p01-versions-1201');
  await click(600, 273, 3000);
  await sleep(3000);
  await shot('p02-versions-selected-1201');

  // ---- mods
  await click(120, 244, 2500);
  await waitScreen('mods');
  await sleep(1500);
  await shot('p03-mods-1201');
  await click(378, 210, 1000);
  await ask('sodium');
  await sleep(4500);
  await shot('p04-mods-search-sodium');
  await click(1182, 315, 500);       // + ADD on first result
  await sleep(7000);
  await shot('p05-mods-after-add');

  // ---- home + play
  await click(120, 116, 2000);
  await waitScreen('home');
  await sleep(1500);
  await shot('p06-home-ready');
  await click(492, 556, 500);
  await sleep(2500);
  await shot('p07-home-launching-3s');
  await sleep(12000);
  await shot('p08-home-launching-15s');
  // go to console to watch the log
  await click(120, 436, 1200);
  await sleep(1500);
  await shot('p09-console-mid');
  await sleep(15000);
  await shot('p10-console-30s');
  await sleep(20000);
  await shot('p11-console-50s');
  let java = '';
  try { java = execSync('tasklist /FI "IMAGENAME eq javaw.exe" /FO CSV /NH', { encoding: 'utf8' }).trim(); } catch (e) { java = 'tasklist error'; }
  console.log('javaw:', java.slice(0, 300));
  try { console.log('java all:', execSync('tasklist /FI "IMAGENAME eq java.exe" /FO CSV /NH', { encoding: 'utf8' }).trim().slice(0, 400)); } catch (e) { }
  await shot('p12-console-52s');
  await click(120, 116, 2000);
  await shot('p13-home-running');
  console.log('end', JSON.stringify(await vars()));
};
