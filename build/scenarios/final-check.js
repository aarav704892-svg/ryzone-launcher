// Quick post-build sanity check: start, screenshot key screens, read live view text.
module.exports = async ({ evaluate, click, shot, sleep }) => {
  const safe = async (expr, dflt) => { try { return await evaluate(expr); } catch (e) { return dflt; } };
  const vars = async () => JSON.parse(await safe(`(() => {
    const s = vm.runtime.getTargetForStage();
    const o = {}; for (const k of Object.keys(s.variables)) o[k] = s.variables[k].value;
    return JSON.stringify({ screen: o.v_screen, rev: o.v_rev, asking: o.v_asking, backdrop: s.getCostumes()[s.currentCostume].name });
  })()`, '{"screen":"?","rev":"?"}'));
  await sleep(6000);
  for (let i = 0; i < 80; i++) { const v = await vars(); if (v.rev !== '-1' && v.rev !== '?') break; await sleep(400); }
  await sleep(1500);
  console.log('ready', JSON.stringify(await vars()));
  await shot('z01-home');
  await click(120, 308, 1500);
  await shot('z02-settings');
  await click(120, 244, 1500);
  await shot('z03-mods');
  await click(120, 372, 1500);
  await shot('z04-accounts');
  await click(120, 436, 1500);
  await shot('z05-console');
  console.log('end', JSON.stringify(await vars()));
};
