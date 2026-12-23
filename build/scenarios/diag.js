// Diagnostic: where do CDP mouse events land in the Scratch stage?
module.exports = async ({ evaluate, send, sleep, shot }) => {
  await sleep(7000);
  const info = await evaluate(`(() => {
    const c = document.querySelector('canvas');
    const r = c.getBoundingClientRect();
    return JSON.stringify({ iw: innerWidth, ih: innerHeight, ow: outerWidth, oh: outerHeight, dpr: devicePixelRatio, rect: [r.left, r.top, r.width, r.height], vv: window.visualViewport ? [visualViewport.width, visualViewport.height, visualViewport.scale] : null, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight });
  })()`);
  console.log('layout', info);
  const probe = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await sleep(250);
    const m = await evaluate(`(() => { const s = vm.runtime.getTargetForStage(); return JSON.stringify({ mx: Math.round(vm.runtime._mouseX * 10) / 10, my: Math.round(vm.runtime._mouseY * 10) / 10, sx: s.variables.v_sx.value, sy: s.variables.v_sy.value, screen: s.variables.v_screen.value }); })()`);
    console.log('move', x, y, '->', m);
  };
  await probe(120, 180);
  await probe(120, 244);
  await probe(120, 308);
  await probe(640, 360);
  await probe(300, 100);
  await probe(300, 650);
};
