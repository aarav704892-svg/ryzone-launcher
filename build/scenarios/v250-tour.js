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

  await waitFor(`window.RyZoneLauncher && document.getElementById('rz-discord-btn') && document.getElementById('rz-discord-btn').style.display === 'flex'`, 30000, 'discord button visible');
  await sleep(1600);
  await shot('v25-01-home-discord.png');

  // Verify top bar bounding boxes don't overlap
  const barInfo = await evaluate(`(() => {
    const s = document.getElementById('rz-skins-btn');
    const d = document.getElementById('rz-discord-btn');
    const sr = s ? s.getBoundingClientRect() : null;
    const dr = d ? d.getBoundingClientRect() : null;
    return {
      skins: sr ? { x: Math.round(sr.x), y: Math.round(sr.y), w: Math.round(sr.width), r: Math.round(sr.right), text: s.textContent.trim() } : null,
      discord: dr ? { x: Math.round(dr.x), y: Math.round(dr.y), w: Math.round(dr.width), r: Math.round(dr.right), text: d.textContent.trim() } : null,
      overlap: (sr && dr) ? (dr.left < sr.right) : false
    };
  })()`);
  console.log('TOP_BAR:', JSON.stringify(barInfo));

  // Create offline account
  await evaluate(`window.RyZoneLauncher.call('accountOffline', 'VipTester')`);
  await sleep(500);

  // Open Skins Studio and verify VIP Cape button
  await evaluate(`document.getElementById('rz-skins-btn').click()`);
  await waitFor(`document.getElementById('rz-vip-cape')`, 15000, 'vip cape button');
  await sleep(700);
  const beforeTxt = await evaluate(`document.getElementById('rz-vip-cape').textContent.trim()`);
  console.log('VIP_BEFORE:', beforeTxt);
  await shot('v25-02-skins-vip-locked.png');

  // Click the real VIP Cape / Discord button (RYZONE_NO_BROWSER=1 prevents opening browser)
  await evaluate(`document.getElementById('rz-vip-cape').click()`);
  await sleep(900);
  await shot('v25-03-skins-vip-unlocked.png');

  const afterTxt = await evaluate(`document.getElementById('rz-vip-cape').textContent.trim()`);
  console.log('VIP_AFTER:', afterTxt);
  if (!afterTxt.includes('VIP CAPE: ON')) throw new Error('Expected VIP CAPE: ON, got: ' + afterTxt);

  // Verify cape PNG written to CustomSkinLoader/LocalSkin/capes/VipTester.png
  const tmpRoot = process.env.RYZONE_APPDATA;
  const capeDst = path.join(tmpRoot, '.ryzone', 'CustomSkinLoader', 'LocalSkin', 'capes', 'VipTester.png');
  if (!fs.existsSync(capeDst)) throw new Error('Missing VIP cape PNG on disk: ' + capeDst);
  const capeSize = fs.statSync(capeDst).size;
  console.log('PASS VIP Cape synced to disk:', capeDst, capeSize + ' B');

  // Toggle OFF via real button click, check file removed
  await evaluate(`document.getElementById('rz-vip-cape').click()`);
  await sleep(600);
  const offTxt = await evaluate(`document.getElementById('rz-vip-cape').textContent.trim()`);
  console.log('TOGGLE_OFF:', offTxt, 'exists=' + fs.existsSync(capeDst));
  if (!offTxt.includes('OFF') || fs.existsSync(capeDst)) throw new Error('VIP Cape toggle OFF failed');

  // Toggle ON via real button click, check file restored
  await evaluate(`document.getElementById('rz-vip-cape').click()`);
  await sleep(600);
  const onTxt = await evaluate(`document.getElementById('rz-vip-cape').textContent.trim()`);
  console.log('TOGGLE_ON:', onTxt, 'exists=' + fs.existsSync(capeDst));
  if (!onTxt.includes('ON') || !fs.existsSync(capeDst)) throw new Error('VIP Cape toggle ON failed');

  // Close modal via real close button
  await evaluate(`document.getElementById('rz-sk-close').click()`);
  await sleep(300);

  console.log('ALL v2.5.0 DISCORD & VIP CAPE TESTS PASSED!');
};
