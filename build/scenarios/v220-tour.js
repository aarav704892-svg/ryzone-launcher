// Automated v2.2.0 verification: Update Banner + 25-item scrollable Mods & Packs + Adding Animation + Sound FX
module.exports = async ({ evaluate, click, shot, sleep }) => {
  const assert = (cond, msg) => {
    console.log((cond ? 'PASS ' : 'FAIL ') + msg);
    if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  };
  const waitFor = async (fn, timeoutMs = 30000, label = '') => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      try { if (await fn()) return true; } catch (e) {}
      await sleep(200);
    }
    throw new Error('waitFor timeout: ' + label);
  };

  // 1) Wait for startup + check Update Notification Banner (forced via RYZONE_TEST_UPDATE_VERSION=2.3.0)
  await waitFor(async () => {
    return await evaluate(`(() => {
      const s = window.RyZoneLauncher && window.RyZoneLauncher.getState && window.RyZoneLauncher.getState();
      return !!(s && s.screen && s.updateAvailable === '1');
    })()`);
  }, 60000, 'app start + update banner');
  await sleep(600);
  const upText = await evaluate(`document.getElementById('rz-update-bar') ? document.getElementById('rz-update-bar').innerText : ''`);
  assert(upText.includes('2.3.0') && upText.includes('DOWNLOAD UPDATE'), 'update banner visible: ' + upText.replace(/\n/g, ' | '));
  await shot('u01-update-banner');

  // Dismiss banner
  await evaluate(`document.getElementById('rz-up-later').click()`);
  await sleep(400);
  const upHidden = await evaluate(`!document.getElementById('rz-update-bar').className.includes('rz-up-show')`);
  assert(upHidden, 'update banner dismissed cleanly via LATER');

  // Select 1.20.1 quickly so Modrinth returns plenty of Fabric mods & packs
  await evaluate(`window.RyZoneLauncher.call('verSelect', '1.20.1')`);
  await waitFor(async () => await evaluate(`window.RyZoneLauncher.getState().mcVersion === '1.20.1' && window.RyZoneLauncher.getState().busy === '0'`), 20000, 'select 1.20.1');

  // 2) Open MODS & FPS -> confirm 25 scrollable items
  await click(120, 232, 1500);
  await waitFor(async () => await evaluate(`window.RyZoneLauncher.getState().screen === 'mods' && document.querySelectorAll('#rz-list-scroll .rz-row').length >= 15`), 25000, 'mods list loaded');
  const modCount = await evaluate(`document.querySelectorAll('#rz-list-scroll .rz-row').length`);
  assert(modCount === 25, 'mods list loaded 25 items (got ' + modCount + ')');
  await sleep(1200);
  await shot('u02-mods-top');

  // Scroll down inside the mods list
  const scrolledMods = await evaluate(`(() => {
    const el = document.getElementById('rz-list-scroll');
    el.scrollTop = 620;
    return { scrollTop: el.scrollTop, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight };
  })()`);
  assert(scrolledMods.scrollTop > 200 && scrolledMods.scrollHeight > scrolledMods.clientHeight, 'mods list scrolls cleanly: ' + JSON.stringify(scrolledMods));
  await sleep(400);
  await shot('u03-mods-scrolled');

  // 3) Click + ADD on FerriteCore (tiny fast download!) or first visible mod
  await evaluate(`document.getElementById('rz-list-scroll').scrollTop = 0`);
  await sleep(250);
  const clickedMod = await evaluate(`(() => {
    const rows = Array.from(document.querySelectorAll('#rz-list-scroll .rz-row'));
    const target = rows.find(r => /ferrite/i.test(r.innerText)) || rows[1] || rows[0];
    const btn = target.querySelector('.rz-row-btn');
    const name = target.querySelector('.rz-row-title').textContent;
    btn.click();
    return name;
  })()`);
  console.log('Clicked + ADD on mod:', clickedMod);
  await waitFor(async () => {
    const fx = await evaluate(`window.RyZoneLauncher.getLastFx()`);
    return /^mod-added@/.test(fx || '');
  }, 45000, 'mod-added FX + sound');
  await sleep(250);
  const modToast = await evaluate(`({ cls: document.getElementById('rz-fx-toast').className, txt: document.getElementById('rz-fx-toast').innerText, fx: window.RyZoneLauncher.getLastFx() })`);
  assert(modToast.cls.includes('rz-fx-ok') && modToast.txt.includes('MOD ADDED'), 'mod adding toast + checkmark burst + SFX fired: ' + JSON.stringify(modToast));
  await shot('u04-mod-added-fx');

  // 4) Open RESOURCE PACKS -> confirm 25 scrollable items
  await sleep(500);
  await click(120, 296, 1500);
  await waitFor(async () => await evaluate(`window.RyZoneLauncher.getState().screen === 'packs' && document.querySelectorAll('#rz-list-scroll .rz-row').length >= 15`), 25000, 'packs list loaded');
  const packCount = await evaluate(`document.querySelectorAll('#rz-list-scroll .rz-row').length`);
  assert(packCount === 25, 'resource packs list loaded 25 items (got ' + packCount + ')');
  await sleep(1200);
  const scrolledPacks = await evaluate(`(() => {
    const el = document.getElementById('rz-list-scroll');
    el.scrollTop = 500;
    return { scrollTop: el.scrollTop, scrollHeight: el.scrollHeight };
  })()`);
  assert(scrolledPacks.scrollTop > 200, 'packs list scrolls cleanly: ' + JSON.stringify(scrolledPacks));
  await shot('u05-packs-25');

  // 5) Install a small resource pack -> verify FX + SFX
  await evaluate(`document.getElementById('rz-list-scroll').scrollTop = 0`);
  await sleep(200);
  const clickedPack = await evaluate(`(() => {
    const rows = Array.from(document.querySelectorAll('#rz-list-scroll .rz-row'));
    const target = rows.find(r => /low.*fire|chat.*report|translation/i.test(r.innerText)) || rows[0];
    target.querySelector('.rz-row-btn').click();
    return target.querySelector('.rz-row-title').textContent;
  })()`);
  console.log('Clicked + ADD on pack:', clickedPack);
  await waitFor(async () => {
    const fx = await evaluate(`window.RyZoneLauncher.getLastFx()`);
    return /^pack-added@/.test(fx || '');
  }, 45000, 'pack-added FX + sound');
  await sleep(250);
  const packToast = await evaluate(`({ cls: document.getElementById('rz-fx-toast').className, txt: document.getElementById('rz-fx-toast').innerText, fx: window.RyZoneLauncher.getLastFx() })`);
  assert(packToast.cls.includes('rz-fx-ok') && packToast.txt.includes('RESOURCE PACK ADDED'), 'pack adding toast + checkmark burst + SFX fired: ' + JSON.stringify(packToast));
  await shot('u06-pack-added-fx');

  // 6) Switch to INSTALLED tab and REMOVE the pack -> verify remove FX
  await click(754, 210, 900); // INSTALLED button
  await waitFor(async () => await evaluate(`window.RyZoneLauncher.getState().packMode === 'installed' && document.querySelectorAll('#rz-list-scroll .rz-row').length >= 1`), 10000, 'installed packs list');
  await evaluate(`document.querySelector('#rz-list-scroll .rz-row-btn').click()`);
  await waitFor(async () => {
    const fx = await evaluate(`window.RyZoneLauncher.getLastFx()`);
    return /^removed@/.test(fx || '');
  }, 15000, 'removed FX + sound');
  await sleep(200);
  await shot('u07-pack-removed');
  console.log('ALL v2.2.0 TESTS PASSED!');
};
