// CDP driver: launches the packaged exe with remote debugging, then runs a scenario module.
// usage: node cdp2.js <exe> <scenario.js> [outDir]
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const EXE = process.argv[2];
const SCENARIO = process.argv[3];
const OUT = process.argv[4] || path.join(__dirname, 'preview');
const port = 9333 + Math.floor(Math.random() * 400);
const userData = path.join(__dirname, 'tmp-profile-' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getTarget() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`);
      const list = await res.json();
      const page = list.find(t => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) return page;
    } catch (e) { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('no CDP target');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  process.env.CDP_PORT = String(port);
  const child = spawn(EXE, [`--remote-debugging-port=${port}`, `--user-data-dir=${userData}`], { stdio: 'ignore' });
  let ws;
  try {
    const page = await getTarget();
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      else if (msg.method === 'Runtime.consoleAPICalled' || msg.method === 'Runtime.exceptionThrown') events.push(msg);
    };
    const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
    await send('Runtime.enable');
    await send('Page.enable');

    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result && r.result.exceptionDetails) {
        throw new Error('eval failed: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 600));
      }
      return r.result && r.result.result ? r.result.result.value : undefined;
    };
    const click = async (x, y, waitMs = 700) => {
      // Move the synthetic pointer and make sure the Scratch mouse sensor really reads (x, y)
      // before pressing: the real OS cursor can emit a stray mousemove when a window opens.
      for (let i = 0; i < 12; i++) {
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        await sleep(45);
        let pos = null;
        try {
          pos = await evaluate(`(() => { const m = vm.runtime.ioDevices.mouse; return [m.getClientX(), m.getClientY()]; })()`);
        } catch (e) { /* vm not ready yet */ }
        if (pos && Math.abs(pos[0] - x) < 0.6 && Math.abs(pos[1] - y) < 0.6) break;
        await sleep(60);
      }
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await sleep(45);
      // re-assert the position while the button is down (the click broadcast runs next frame)
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 });
      await sleep(60);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      await sleep(waitMs);
    };
    const typeText = async (text) => {
      await send('Input.insertText', { text });
      await sleep(120);
    };
    const pressKey = async (key, code, keyCode) => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
      await sleep(40);
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
      await sleep(150);
    };
    const shot = async (name) => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(OUT, name.endsWith('.png') ? name : name + '.png');
      fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
      console.log('[shot]', file);
      return file;
    };
    const scenario = require(path.resolve(SCENARIO));
    await scenario({ send, evaluate, click, typeText, pressKey, shot, sleep, events, child });
    console.log('[scenario done]');
  } catch (e) {
    console.error('[cdp2 error]', e && e.stack || e);
  } finally {
    try { if (ws) ws.close(); } catch (e) {}
    try { child.kill(); } catch (e) {}
    await sleep(1200);
    try { execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' }); } catch (e) {}
    try { fs.rmSync(userData, { recursive: true, force: true }); } catch (e) {}
    process.exit(0);
  }
})();
