// Diagnostic 2: does CDP mouseMoved update the Scratch mouse sensor?
module.exports = async ({ evaluate, send, sleep }) => {
  await sleep(7000);
  const read = async (tag) => {
    const m = await evaluate(`(() => { const mo = vm.runtime.ioDevices.mouse; const s = vm.runtime.getTargetForStage(); return JSON.stringify({ cx: mo.getClientX(), cy: mo.getClientY(), gx: Math.round(mo.getScratchX()), gy: Math.round(mo.getScratchY()), down: mo.getIsDown(), sx: s.variables.v_sx.value, sy: s.variables.v_sy.value, screen: s.variables.v_screen.value, hit: s.variables.v_hit.value, el: (document.elementFromPoint(120, 180) || {}).tagName + '/' + (document.elementFromPoint(120, 180) || {}).className }); })()`);
    console.log(tag, m);
  };
  await read('t0');
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 120, y: 180 });
  await sleep(300);
  await read('after move 120,180');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 120, y: 180, button: 'left', clickCount: 1 });
  await sleep(300);
  await read('after press 120,180');
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 120, y: 180, button: 'left', clickCount: 1 });
  await sleep(800);
  await read('after release 120,180');
  // second attempt: move then press at a very different spot
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 120, y: 120 });
  await sleep(300);
  await read('after move 120,120');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 120, y: 120, button: 'left', clickCount: 1 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 120, y: 120, button: 'left', clickCount: 1 });
  await sleep(800);
  await read('after click 120,120');
};
