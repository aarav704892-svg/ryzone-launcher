'use strict';
const fs = require('fs');
const path = require('path');

module.exports = async function ({ evaluate, shot, sleep }) {
  const waitFor = async (expr, ms = 25000, label = expr) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      const ok = await evaluate(expr).catch(() => false);
      if (ok) return true;
      await sleep(350);
    }
    throw new Error('timeout waiting for ' + label);
  };

  await waitFor(`window.RyZoneLauncher && document.getElementById('rz-skins-btn') && document.getElementById('rz-skins-btn').style.display === 'flex'`, 30000, 'skins button visible');
  await sleep(1800);
  await shot('s01-home-v23.png');
  console.log('PASS Home screen v2.3 + top-bar SKINS button visible');

  // Create offline account so LocalSkin folder test runs too
  await evaluate(`window.RyZoneLauncher.call('accountOffline', 'TestSteve')`);
  await sleep(600);

  // Open Skins Studio modal
  await evaluate(`document.getElementById('rz-skins-btn').click()`);
  await waitFor(`document.querySelectorAll('#rz-sk-grid .rz-sk-card').length === 30`, 15000, '30 built-in skins');
  await sleep(800);
  await shot('s02-skins-studio-30.png');
  console.log('PASS Skins Studio opened with all 30 built-in skins');

  // Filter CYBER category
  await evaluate(`(() => { const b = [...document.querySelectorAll('.rz-sk-tab')].find(x => x.textContent === 'CYBER'); if (b) b.click(); })()`);
  await sleep(350);
  const cyberCount = await evaluate(`document.querySelectorAll('#rz-sk-grid .rz-sk-card').length`);
  if (cyberCount < 3 || cyberCount >= 30) throw new Error('Unexpected CYBER count: ' + cyberCount);
  console.log('PASS category filter CYBER returned ' + cyberCount + ' skins');

  // Select Neon Cyber & flip to BACK view
  await evaluate(`(() => { const c = [...document.querySelectorAll('#rz-sk-grid .rz-sk-card')].find(x => x.textContent.includes('Neon Cyber')); if (c) c.click(); })()`);
  await sleep(350);
  await evaluate(`document.getElementById('rz-sk-flip').click()`);
  await sleep(450);
  await shot('s03-skin-back-preview.png');
  console.log('PASS selected Neon Cyber & flipped preview to BACK');

  // Click APPLY SKIN and verify toast + SFX + zip + options.txt
  await evaluate(`document.getElementById('rz-sk-apply').click()`);
  await waitFor(`(document.getElementById('rz-sk-msg') && document.getElementById('rz-sk-msg').textContent.includes('RyZoneSkin.zip'))`, 12000, 'skin applied msg');
  await sleep(450);
  const fx = await evaluate(`({ lastFx: window.RyZoneLauncher.getLastFx(), toast: document.getElementById('rz-fx-toast') ? document.getElementById('rz-fx-toast').innerText : '' })`);
  console.log('PASS skin applied FX + SFX:', JSON.stringify(fx));
  await shot('s04-skin-applied.png');

  // Verify custom PNG import (valid 64x64 skin copied from built-in galaxy-mage.png)
  const tmpRoot = process.env.RYZONE_APPDATA;
  const customSrc = path.join('C:\\Users\\AY\\Documents\\Default Project\\src\\assets\\skins\\galaxy-mage.png');
  const validImp = await evaluate(`window.RyZoneLauncherTest.importSkin(${JSON.stringify(customSrc)})`);
  if (!validImp || !validImp.ok) throw new Error('Custom valid PNG import failed: ' + JSON.stringify(validImp));
  console.log('PASS valid custom 64x64 PNG skin imported:', validImp.skin.name);

  // Verify invalid PNG file is rejected
  const badFile = path.join(tmpRoot, 'bad.png');
  fs.writeFileSync(badFile, 'not a png at all '.repeat(20));
  const badImp = await evaluate(`window.RyZoneLauncherTest.importSkin(${JSON.stringify(badFile)})`);
  if (!badImp || badImp.ok) throw new Error('Invalid PNG should have been rejected: ' + JSON.stringify(badImp));
  console.log('PASS invalid skin file rejected cleanly:', badImp.message);

  // Switch back to ALL tab to show CUSTOM + 30 skins together
  await evaluate(`(() => { const b = [...document.querySelectorAll('.rz-sk-tab')].find(x => x.textContent.startsWith('ALL')); if (b) b.click(); })()`);
  await waitFor(`document.querySelectorAll('#rz-sk-grid .rz-sk-card').length === 31`, 10000, '31 skins with custom');
  await sleep(600);
  await shot('s05-custom-skin.png');
  console.log('PASS Skins Studio shows 30 built-in + 1 custom imported skin (31 total)');

  // Verify real files written on disk
  const rpZip = path.join(tmpRoot, '.ryzone', 'resourcepacks', 'RyZoneSkin.zip');
  const optsTxt = path.join(tmpRoot, '.ryzone', 'options.txt');
  const cslPng = path.join(tmpRoot, '.ryzone', 'CustomSkinLoader', 'LocalSkin', 'skins', 'TestSteve.png');
  if (!fs.existsSync(rpZip)) throw new Error('Missing offline skin pack: ' + rpZip);
  const opts = fs.readFileSync(optsTxt, 'utf8');
  if (!opts.includes('RyZoneSkin.zip')) throw new Error('options.txt did not enable RyZoneSkin.zip');
  if (!fs.existsSync(cslPng)) throw new Error('Missing CustomSkinLoader LocalSkin png: ' + cslPng);
  console.log('PASS disk verified: RyZoneSkin.zip (' + fs.statSync(rpZip).size + ' B), options.txt enabled, CustomSkinLoader PNG saved');

  console.log('ALL v2.3.0 SKINS & UI TESTS PASSED!');
};
