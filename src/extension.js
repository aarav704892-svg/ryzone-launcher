(function (Scratch) {
  'use strict';
  if (!Scratch.extensions || !Scratch.extensions.unsandboxed) {
    throw new Error('RyZone Launcher bridge needs an unsandboxed environment');
  }

  var state = {};
  var lastRev = '-1';
  var bound = false;
  var pending = [];

  function bridge() {
    try { return window.RyZoneLauncher || null; } catch (e) { return null; }
  }

  function flush() {
    var b = bridge();
    if (!b || !pending.length) return;
    var q = pending.splice(0, pending.length);
    for (var i = 0; i < q.length; i++) {
      try { b.call(q[i][0], q[i][1], q[i][2]); } catch (e) { /* ignore */ }
    }
  }

  function attach() {
    if (bound) return;
    var b = bridge();
    if (!b || typeof b.onState !== 'function') return;
    bound = true;
    b.onState(function (view) {
      if (view && typeof view === 'object') {
        state = view;
        lastRev = view.rev == null ? lastRev : String(view.rev);
      }
    });
    flush();
  }

  class RyZoneLauncherExtension {
    getInfo() {
      return {
        id: 'ryzone',
        name: 'RyZone Launcher',
        color1: '#E11D48',
        color2: '#B91C1C',
        color3: '#8F0B20',
        blocks: [
          {
            opcode: 'call',
            blockType: Scratch.BlockType.COMMAND,
            text: 'call [method] a [a] b [b]',
            arguments: {
              method: { type: Scratch.ArgumentType.STRING, defaultValue: 'sync' },
              a: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
              b: { type: Scratch.ArgumentType.STRING, defaultValue: '' }
            }
          },
          {
            opcode: 'get',
            blockType: Scratch.BlockType.REPORTER,
            text: 'get [key]',
            arguments: {
              key: { type: Scratch.ArgumentType.STRING, defaultValue: 'rev' }
            }
          }
        ]
      };
    }

    call(args) {
      attach();
      var m = String(args.method == null ? '' : args.method);
      var a = args.a == null ? '' : String(args.a);
      var b = args.b == null ? '' : String(args.b);
      var br = bridge();
      if (br) {
        try { br.call(m, a, b); } catch (e) { /* ignore */ }
      } else {
        pending.push([m, a, b]);
      }
    }

    get(args) {
      attach();
      var key = String(args.key == null ? '' : args.key);
      if (key === 'rev') return lastRev;
      if (key === 'bridge') return bound ? '1' : '0';
      var v = state[key];
      return v == null ? '' : String(v);
    }
  }

  Scratch.extensions.register(new RyZoneLauncherExtension());

  // If the bridge appears slightly later (preload ordering), keep trying for a few seconds.
  if (!attach()) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (attach() || tries > 100) clearInterval(timer);
    }, 60);
  }
})(Scratch);
