// UI tour: screenshots every screen and exercises navigation, ask prompts and engine calls.
module.exports = async ({ evaluate, click, typeText, pressKey, shot, sleep }) => {
  const vars = async () => JSON.parse(await evaluate(`(() => {
    const s = vm.runtime.getTargetForStage();
    const o = {}; for (const k of Object.keys(s.variables)) o[k] = s.variables[k].value;
    return JSON.stringify({ screen: o.v_screen, rev: o.v_rev, asking: o.v_asking, hit: o.v_hit, sx: o.v_sx, sy: o.v_sy });
  })()`));
  const ext = async (key) => evaluate(`(() => {
    const em = vm.extensionManager; const inst = em._loadedExtensions && em._loadedExtensions.get ? null : null;
    const s = vm.runtime.getTargetForStage();
    return null;
  })()`);
  const waitFor = async (fn, timeoutMs = 20000, label = '') => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      try { if (await fn()) return true; } catch (e) { /* retry */ }
      await sleep(250);
    }
    console.log('[waitFor timeout]', label);
    return false;
  };
  const ready = async () => {
    await waitFor(async () => {
      const ok = await evaluate(`(() => { try { return !!(window.RyZoneLauncher && window.RyZoneLauncher.getState && window.RyZoneLauncher.getState().screen); } catch (e) { return false; } })()`);
      if (!ok) return false;
      const v = await vars();
      return v.rev !== '-1' && v.rev !== -1;
    }, 120000, 'project start');
    await sleep(1500);
  };
  const ask = async (text) => {
    await sleep(500);
    await typeText(text);
    await click(1240, 676, 400); // checkmark submit button of the Scratch ask prompt
  };
  // Reads the thumbnail overlay (injected by the Electron preload) so screenshots and
  // the DOM can be checked together: which slots are shown and whether each image loaded.
  const thumbs = async () => JSON.parse(await evaluate(`(() => {
    const layer = document.getElementById('rz-thumb-layer');
    if (!layer) return JSON.stringify({ present: false });
    const out = [];
    for (const box of layer.children) {
      const img = box.querySelector('img');
      out.push({ shown: box.style.display !== 'none', src: img && img.getAttribute('src') ? img.getAttribute('src') : '', loaded: !!(img && img.complete && img.naturalWidth > 0), visible: img ? img.style.visibility : '', x: box.style.left, y: box.style.top, w: box.style.width, h: box.style.height });
    }
    return JSON.stringify({ present: true, display: layer.style.display, slots: out });
  })()`));

  await ready();
  console.log('start vars', JSON.stringify(await vars()));
  await shot('t01-home');

  // ---- versions
  await click(120, 180, 1200);
  console.log('after nav versions', JSON.stringify(await vars()));
  await shot('t02-versions');

  await click(434, 179, 900);            // RELEASES chip
  await shot('t03-versions-releases');

  await click(1128, 179, 900);           // SEARCH
  console.log('asking?', JSON.stringify(await vars()));
  await ask('1.20');
  await sleep(900);
  await shot('t04-versions-search');

  await click(600, 273, 3500);           // first row -> select
  await shot('t05-versions-selected');

  // ---- mods
  await click(120, 244, 1500);
  await shot('t06-mods');

  await click(378, 210, 900);            // SEARCH MODS
  await ask('sodium');
  await sleep(4500);
  await shot('t07-mods-search');
  console.log('thumbs(mods)', await thumbs());

  // ---- resource packs
  await click(120, 308, 2500);
  await shot('t08-packs');
  console.log('thumbs(packs)', await thumbs());

  // ---- settings
  await click(120, 372, 1200);
  await shot('t09-settings');
  await click(698, 229, 900);            // + RAM
  await shot('t10-settings-plus');
  await click(626, 229, 900);            // - RAM (back)

  // ---- appearance (theme swatches / custom background / custom icon DOM panel)
  await click(120, 436, 1500);
  await shot('t11-appearance');

  // ---- accounts
  await click(120, 500, 1200);
  await shot('t12-accounts');
  await click(420, 497, 900);            // ADD OFFLINE ACCOUNT
  await ask('Steve_Test');
  await sleep(900);
  await shot('t13-accounts-added');

  // ---- console
  await click(120, 564, 1200);
  await shot('t14-console');

  // ---- login (device code)
  await click(120, 500, 1000);
  await click(740, 497, 5000);           // SIGN IN WITH MICROSOFT
  console.log('login vars', JSON.stringify(await vars()));
  await shot('t15-login');
  await click(380, 626, 1500);           // CANCEL SIGN-IN
  await shot('t16-accounts-after-cancel');

  // ---- home again
  await click(120, 116, 1500);
  await shot('t17-home-again');
  console.log('end vars', JSON.stringify(await vars()));
};
