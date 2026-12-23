// First-run experience with a completely empty data directory.
module.exports = async ({ evaluate, click, typeText, shot, sleep }) => {
  const safe = async (expr, dflt) => { try { return await evaluate(expr); } catch (e) { return dflt; } };
  const vars = async () => JSON.parse(await safe(`(() => {
    const s = vm.runtime.getTargetForStage();
    const o = {}; for (const k of Object.keys(s.variables)) o[k] = s.variables[k].value;
    return JSON.stringify({ screen: o.v_screen, rev: o.v_rev, asking: o.v_asking });
  })()`, '{"screen":"?","rev":"?"}'));
  const ask = async (text) => { await sleep(600); await typeText(text); await click(1240, 676, 500); };
  await sleep(6000);
  for (let i = 0; i < 80; i++) { const v = await vars(); if (v.rev !== '-1' && v.rev !== '?') break; await sleep(400); }
  await sleep(2500);
  await shot('f01-home-fresh');
  await click(120, 372, 1500);
  await shot('f02-accounts-empty');
  await click(420, 497, 1000);
  await ask('ABCDEFGHIJKLMNOP');
  await sleep(1000);
  await shot('f03-accounts-longname');
  await click(120, 180, 1200);
  await click(575, 179, 1500);         // SNAPSHOTS chip
  await click(600, 273, 6000);         // select first snapshot (downloads version json)
  await shot('f04-versions-snapshot');
  await click(120, 116, 2500);
  await shot('f05-home-snapshot');
  await click(120, 308, 1500);
  await shot('f06-settings-snapshot');
  await click(120, 436, 1500);
  await shot('f07-console-fresh');
  console.log('end', JSON.stringify(await vars()));
};
