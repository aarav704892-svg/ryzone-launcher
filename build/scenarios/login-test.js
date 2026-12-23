module.exports = async ({ evaluate, click, shot, sleep }) => {
  await sleep(5000);
  const vars = async () => {
    try {
      return JSON.parse(await evaluate(`(() => {
        const s = vm.runtime.getTargetForStage();
        const o = {}; for (const k of Object.keys(s.variables)) o[k] = s.variables[k].value;
        return JSON.stringify({ screen: o.v_screen, rev: o.v_rev, asking: o.v_asking, backdrop: s.currentCostume, backdropName: s.getCostumes()[s.currentCostume].name });
      })()`));
    } catch (e) { return { screen: '?', rev: '?', err: String(e && e.message || e).slice(0, 400) }; }
  };
  const t0 = Date.now();
  while (Date.now() - t0 < 30000) {
    const v = await vars();
    if (v.rev !== '-1' && v.rev !== -1 && v.rev !== '?') break;
    await sleep(300);
  }
  await sleep(1500);
  console.log('0 ready', JSON.stringify(await vars()));
  await click(120, 372, 1200);
  console.log('1 accounts', JSON.stringify(await vars()));
  await click(740, 497, 5000);
  console.log('2 login', JSON.stringify(await vars()), 'vis', await evaluate('document.visibilityState + " focus=" + document.hasFocus()'));
  await shot('l01-login');
  await click(620, 626, 1500);
  console.log('3 back', JSON.stringify(await vars()));
  await shot('l02-after-back');
  await click(120, 180, 1200);
  console.log('4 versions', JSON.stringify(await vars()));
  await shot('l03-versions');
};
