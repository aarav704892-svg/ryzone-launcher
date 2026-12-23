'use strict';
// Minimal sb3 block builder kit: builds Scratch 3 project.json blocks, procedures and assets.

const crypto = require('crypto');

// ---------------------------------------------------------------- value helpers
const V = name => ({ k: 'var', name });
const SUB = stmts => ({ k: 'sub', stmts: stmts || [] });
const BC = name => ({ k: 'broadcast', name });
const ARG = name => ({ op: 'argument_reporter_string_number', fields: { VALUE: name } });
const callSpec = (proc, args) => ({ k: 'call', proc, args: args || [] });

// ---------------------------------------------------------------- statements
const S = {
  set: (name, value) => ({ op: 'data_setvariableto', inputs: { VALUE: value }, fields: { VARIABLE: name } }),
  change: (name, value) => ({ op: 'data_changevariableby', inputs: { VALUE: value }, fields: { VARIABLE: name } }),
  ifThen: (cond, body) => ({ op: 'control_if', inputs: { CONDITION: cond, SUBSTACK: SUB(body) } }),
  ifElse: (cond, body, body2) => ({ op: 'control_if_else', inputs: { CONDITION: cond, SUBSTACK: SUB(body), SUBSTACK2: SUB(body2) } }),
  forever: body => ({ op: 'control_forever', inputs: { SUBSTACK: SUB(body) } }),
  repeat: (times, body) => ({ op: 'control_repeat', inputs: { TIMES: times, SUBSTACK: SUB(body) } }),
  wait: secs => ({ op: 'control_wait', inputs: { DURATION: secs } }),
  ask: q => ({ op: 'sensing_askandwait', inputs: { QUESTION: q } }),
  broadcast: name => ({ op: 'event_broadcast', inputs: { BROADCAST_INPUT: BC(name) } }),
  broadcastWait: name => ({ op: 'event_broadcastandwait', inputs: { BROADCAST_INPUT: BC(name) } }),
  stopScript: () => ({ op: 'control_stop', fields: { STOP_OPTION: 'this script' }, mutation: { tagName: 'mutation', children: [], hasnext: 'false' } }),
  setBackdrop: v => ({ op: 'looks_switchbackdropto', inputs: { BACKDROP: v } }),
  setCostume: v => ({ op: 'looks_switchcostumeto', inputs: { COSTUME: v } }),
  setSize: v => ({ op: 'looks_setsizeto', inputs: { SIZE: v } }),
  goto: (x, y) => ({ op: 'motion_gotoxy', inputs: { X: x, Y: y } }),
  show: () => ({ op: 'looks_show' }),
  hide: () => ({ op: 'looks_hide' }),
  penClear: () => ({ op: 'pen_clear' }),
  penUp: () => ({ op: 'pen_penUp' }),
  penDown: () => ({ op: 'pen_penDown' }),
  stamp: () => ({ op: 'pen_stamp' }),
  penColor: hex => ({ op: 'pen_setPenColorToColor', inputs: { COLOR: { k: 'raw', arr: [1, [9, hex]] } } }),
  penSize: n => ({ op: 'pen_setPenSizeTo', inputs: { SIZE: n } })
};

// ---------------------------------------------------------------- reporters / booleans
const X = {
  add: (a, b) => ({ op: 'operator_add', inputs: { NUM1: a, NUM2: b } }),
  sub: (a, b) => ({ op: 'operator_subtract', inputs: { NUM1: a, NUM2: b } }),
  mul: (a, b) => ({ op: 'operator_multiply', inputs: { NUM1: a, NUM2: b } }),
  div: (a, b) => ({ op: 'operator_divide', inputs: { NUM1: a, NUM2: b } }),
  mod: (a, b) => ({ op: 'operator_mod', inputs: { NUM1: a, NUM2: b } }),
  round: a => ({ op: 'operator_round', inputs: { NUM: a } }),
  math: (op, a) => ({ op: 'operator_mathop', fields: { OPERATOR: op }, inputs: { NUM: a } }),
  join: (a, b) => ({ op: 'operator_join', inputs: { STRING1: a, STRING2: b } }),
  letter: (i, s) => ({ op: 'operator_letter_of', inputs: { LETTER: i, STRING: s } }),
  len: s => ({ op: 'operator_length', inputs: { STRING: s } }),
  contains: (a, b) => ({ op: 'operator_contains', inputs: { STRING1: a, STRING2: b }, bool: true }),
  eq: (a, b) => ({ op: 'operator_equals', inputs: { OPERAND1: a, OPERAND2: b }, bool: true }),
  gt: (a, b) => ({ op: 'operator_gt', inputs: { OPERAND1: a, OPERAND2: b }, bool: true }),
  lt: (a, b) => ({ op: 'operator_lt', inputs: { OPERAND1: a, OPERAND2: b }, bool: true }),
  and: (a, b) => ({ op: 'operator_and', inputs: { OPERAND1: a, OPERAND2: b }, bool: true }),
  or: (a, b) => ({ op: 'operator_or', inputs: { OPERAND1: a, OPERAND2: b }, bool: true }),
  not: a => ({ op: 'operator_not', inputs: { OPERAND: a }, bool: true }),
  itemNum: (item, list) => ({ op: 'data_itemnumoflist', inputs: { ITEM: item }, fields: { LIST: list } }),
  item: (idx, list) => ({ op: 'data_itemoflist', inputs: { INDEX: idx }, fields: { LIST: list } }),
  mouseX: () => ({ op: 'sensing_mousex' }),
  mouseY: () => ({ op: 'sensing_mousey' }),
  mouseDown: () => ({ op: 'sensing_mousedown', bool: true }),
  answer: () => ({ op: 'sensing_answer' }),
  get: key => ({ op: 'ryzone_get', inputs: { key } }),
  extCall: (method, a, b) => ({ op: 'ryzone_call', inputs: { method: method, a: a == null ? '' : a, b: b == null ? '' : b } })
};

class Kit {
  constructor(stage, host) {
    this.stage = stage;
    this.host = host;
    this.hb = host.blocks;
    this.vars = stage.variables;
    this.lists = stage.lists;
    this.broadcasts = stage.broadcasts;
    this.n = 0;
    this.procs = {};
  }

  uid(p) { this.n++; return (p || 'b') + this.n.toString(36); }

  defVar(name, init) {
    this.vars['v_' + name] = [name, init === undefined ? 0 : init];
    return name;
  }
  defList(name, items) {
    this.lists['l_' + name] = [name, items || []];
    return name;
  }
  defBroadcast(name) {
    this.broadcasts['m_' + name] = name;
    return name;
  }
  varId(name) { const id = 'v_' + name; if (!this.vars[id]) throw new Error('Unknown variable ' + name); return id; }
  listId(name) { const id = 'l_' + name; if (!this.lists[id]) throw new Error('Unknown list ' + name); return id; }
  broadcastId(name) { const id = 'm_' + name; if (!this.broadcasts[id]) throw new Error('Unknown broadcast ' + name); return id; }

  fieldVal(name, value) {
    if (name === 'VARIABLE') {
      if (typeof value === 'string') return [value, this.varId(value)];
      return value; // already [name, id]
    }
    if (name === 'LIST') {
      if (typeof value === 'string') return [value, this.listId(value)];
      return value;
    }
    if (name === 'BROADCAST_OPTION') {
      if (typeof value === 'string') return [value, this.broadcastId(value)];
      return value;
    }
    return [value, null];
  }

  buildInput(val, parentId) {
    if (val === undefined || val === null) return [1, [10, '']];
    if (Array.isArray(val)) return val;
    if (typeof val === 'number') return [1, [4, String(val)]];
    if (typeof val === 'string') return [1, [10, val]];
    if (val.k === 'raw') return val.arr;
    if (val.k === 'var') return [3, [12, val.name, this.varId(val.name)], [10, '']];
    if (val.k === 'broadcast') return [1, [11, val.name, this.broadcastId(val.name)]];
    if (val.k === 'shadow') {
      // inline shadow block (e.g. a dropdown menu) referenced by its own block id
      const id = this.uid('sh');
      const blk = { opcode: val.opcode, next: null, parent: parentId, inputs: {}, fields: {}, shadow: true, topLevel: false };
      if (val.fields) for (const k of Object.keys(val.fields)) blk.fields[k] = [val.fields[k], null];
      this.hb[id] = blk;
      return [1, id];
    }
    if (val.k === 'sub') {
      const ch = this.chain(val.stmts, parentId);
      return ch ? [2, ch.first] : null;
    }
    if (val.k === 'call') {
      const id = this.addCall(val, parentId);
      return [2, id];
    }
    const id = this.addExpr(val, parentId);
    if (val.bool) return [2, id];
    return [3, id, [10, '']];
  }

  addExpr(spec, parentId) {
    const id = this.uid('e');
    const blk = {
      opcode: spec.op, next: null, parent: parentId, inputs: {}, fields: {},
      shadow: !!spec.shadow, topLevel: false
    };
    this.hb[id] = blk;
    if (spec.fields) for (const k of Object.keys(spec.fields)) blk.fields[k] = this.fieldVal(k, spec.fields[k]);
    if (spec.mutation) blk.mutation = spec.mutation;
    if (spec.inputs) for (const k of Object.keys(spec.inputs)) {
      const inp = this.buildInput(spec.inputs[k], id);
      if (inp) blk.inputs[k] = inp;
    }
    return id;
  }

  addBlock(spec, parentId) {
    const id = this.uid('s');
    const blk = {
      opcode: spec.op, next: null, parent: parentId == null ? null : parentId, inputs: {}, fields: {},
      shadow: false, topLevel: false
    };
    this.hb[id] = blk;
    if (spec.fields) for (const k of Object.keys(spec.fields)) blk.fields[k] = this.fieldVal(k, spec.fields[k]);
    if (spec.mutation) blk.mutation = spec.mutation;
    if (spec.inputs) for (const k of Object.keys(spec.inputs)) {
      const inp = this.buildInput(spec.inputs[k], id);
      if (inp) blk.inputs[k] = inp;
    }
    return id;
  }

  addCall(cs, parentId) {
    const proc = cs.proc;
    const id = this.uid('c');
    const blk = {
      opcode: 'procedures_call', next: null, parent: parentId, inputs: {}, fields: {}, shadow: false, topLevel: false,
      mutation: { tagName: 'mutation', children: [], proccode: proc.proccode, argumentids: JSON.stringify(proc.argIds), warp: proc.warp ? 'true' : 'false' }
    };
    this.hb[id] = blk;
    proc.argIds.forEach((aid, i) => {
      const v = cs.args[i] === undefined ? '' : cs.args[i];
      const inp = this.buildInput(v, id);
      if (inp) blk.inputs[aid] = inp;
    });
    return id;
  }

  chain(stmts, parentId) {
    let first = null, last = null;
    for (const s of stmts) {
      if (!s) continue;
      const par = last || parentId;
      const id = s.k === 'call' ? this.addCall(s, par) : this.addBlock(s, par);
      if (last) this.hb[last].next = id;
      if (!first) first = id;
      last = id;
    }
    return first ? { first, last } : null;
  }

  // name: procedure label; argNames: parameter names (proccode gets canonical "%s" placeholders)
  proc(name, argNames, warp) {
    argNames = argNames || [];
    const proccode = argNames.length ? name + ' ' + argNames.map(() => '%s').join(' ') : name;
    if (this.procs[proccode]) throw new Error('Duplicate procedure ' + proccode);
    const h = crypto.createHash('md5').update(proccode).digest('hex').slice(0, 6);
    const def = {
      name,
      proccode,
      argNames,
      argIds: argNames.map((n, i) => 'arg' + i + '_' + h),
      warp: !!warp
    };
    this.procs[proccode] = def;
    return def;
  }

  define(proc, body, x, y) {
    const defId = this.uid('def');
    const protoId = this.uid('proto');
    this.hb[defId] = {
      opcode: 'procedures_definition', next: null, parent: null, inputs: { custom_block: [1, protoId] }, fields: {},
      shadow: false, topLevel: true, x: x || 40, y: y || 40
    };
    this.hb[protoId] = {
      opcode: 'procedures_prototype', next: null, parent: defId, inputs: {}, fields: {}, shadow: true, topLevel: false,
      mutation: {
        tagName: 'mutation', children: [], proccode: proc.proccode,
        argumentids: JSON.stringify(proc.argIds),
        argumentnames: JSON.stringify(proc.argNames),
        argumentdefaults: JSON.stringify(proc.argNames.map(() => '')),
        warp: proc.warp ? 'true' : 'false'
      }
    };
    proc.argIds.forEach((aid, i) => {
      const rid = this.uid('ar');
      this.hb[rid] = {
        opcode: 'argument_reporter_string_number', next: null, parent: protoId, inputs: {},
        fields: { VALUE: [proc.argNames[i], null] }, shadow: true, topLevel: false
      };
      this.hb[protoId].inputs[aid] = [1, rid];
    });
    const ch = this.chain(body, defId);
    if (ch) this.hb[defId].next = ch.first;
    return defId;
  }

  script(hat, body, x, y) {
    const hid = this.uid('hat');
    const blk = {
      opcode: hat.op, next: null, parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true,
      x: x || 40, y: y || 40
    };
    this.hb[hid] = blk;
    if (hat.fields) for (const k of Object.keys(hat.fields)) blk.fields[k] = this.fieldVal(k, hat.fields[k]);
    const ch = this.chain(body, hid);
    if (ch) blk.next = ch.first;
    return hid;
  }
}

module.exports = { Kit, V, SUB, BC, ARG, callSpec, S, X };
