// Resource packs tour: browse with pictures, search, install (zip + options.txt), installed list, remove.
module.exports = async ({ evaluate, click, typeText, shot, sleep }) => {
  const vars = async () => JSON.parse(await evaluate(`(() => {
    const s = vm.runtime.getTargetForStage();
    const o = {}; for (const k of Object.keys(s.variables)) o[k] = s.variables[k].value;
    const st = (window.RyZoneLauncher && window.RyZoneLauncher.getState) ? window.RyZoneLauncher.getState() : {};
    const out = { screen: o.v_screen, engineScreen: st.screen, rev: st.rev, asking: o.v_asking };
    for (const k of ['packsTitle', 'packMsg', 'packsInfo', 'packMode', 'packBtn1', 'packBtn2', 'packId1', 'packId2', 'packName1', 'packName2', 'packIcon1']) out[k] = st[k];
    return JSON.stringify(out);
  })()`));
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
  const waitFor = async (fn, timeoutMs = 30000, label = '') => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      try { if (await fn()) return true; } catch (e) { /* retry */ }
      await sleep(300);
    }
    console.log('[waitFor timeout]', label);
    return false;
  };
  const ask = async (text) => {
    await sleep(500);
    await typeText(text);
    await click(1240, 676, 400); // checkmark submit button of the Scratch ask prompt
  };

  await waitFor(async () => { const v = await vars(); return v.rev !== '-1' && v.rev !== -1; }, 40000, 'project start');
  await sleep(1500);
  console.log('start', JSON.stringify(await vars()));

  // ---- pick 1.20.1 through the versions screen
  await click(120, 180, 1200);
  await click(1128, 179, 900);
  await ask('1.20');
  await sleep(1000);
  await click(600, 273, 4000);
  console.log('selected', JSON.stringify(await vars()));

  // ---- resource packs: browse
  await click(120, 308, 500);
  await waitFor(async () => { const v = await vars(); return v.screen === 'packs' && !!v.packId1 && v.packMode === 'browse'; }, 30000, 'packs browse');
  await sleep(2500); // let the remote pictures arrive
  console.log('browse', JSON.stringify(await vars()));
  console.log('thumbs(browse)', JSON.stringify(await thumbs()));
  await shot('p01-packs-browse');

  // ---- search
  await click(374, 210, 900);            // SEARCH PACKS
  await ask('faithful');
  await waitFor(async () => { const v = await vars(); return /FAITHFUL/i.test(String(v.packsTitle || '')); }, 30000, 'pack search');
  await sleep(2500);
  console.log('search', JSON.stringify(await vars()));
  console.log('thumbs(search)', JSON.stringify(await thumbs()));
  await shot('p02-packs-search');

  // ---- install first result
  await click(1176, 315, 600);
  await waitFor(async () => { const v = await vars(); return /INSTALLED "|NO COMPATIBLE/.test(String(v.packMsg || '')); }, 90000, 'pack install');
  await sleep(800);
  console.log('installed', JSON.stringify(await vars()));
  await shot('p03-packs-installed-msg');

  // ---- installed list
  await click(754, 210, 1200);           // INSTALLED
  await waitFor(async () => { const v = await vars(); return v.packMode === 'installed'; }, 8000, 'installed mode');
  await sleep(2000);
  console.log('installed-view', JSON.stringify(await vars()));
  console.log('thumbs(installed)', JSON.stringify(await thumbs()));
  await shot('p04-packs-installed-list');

  // ---- remove
  await click(1176, 315, 600);
  await waitFor(async () => { const v = await vars(); return /REMOVED "|COULD NOT/.test(String(v.packMsg || '')); }, 15000, 'pack remove');
  await sleep(600);
  console.log('removed', JSON.stringify(await vars()));
  await shot('p05-packs-removed');

  // ---- back to top packs, then home
  await click(570, 210, 2000);           // TOP PACKS
  await sleep(1200);
  console.log('top', JSON.stringify(await vars()));
  await shot('p06-packs-top-again');
  await click(120, 116, 1200);           // HOME
  await sleep(600);
  console.log('home', JSON.stringify(await vars()));
  console.log('thumbs(home-hidden)', JSON.stringify(await thumbs()));
  await shot('p07-home');
};
