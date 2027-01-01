// MONOCORE-1 debugger: runs a Monocore (sim/core.js) one instruction at a time, up to a breakpoint or
// a whole frame, with exactly the same result as runFrame(); disassembles and explains instructions.
// No page code here: works in the browser (window.MonocoreDebugger) and in Node (module.exports).
(function (root) {
  'use strict';

  const REG = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5',
    'a6', 'a7', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];
  const CSR = { 0x300: 'mstatus', 0x301: 'misa', 0x304: 'mie', 0x305: 'mtvec', 0x320: 'mcountinhibit', 0x340: 'mscratch',
    0x341: 'mepc', 0x342: 'mcause', 0x343: 'mtval', 0x344: 'mip', 0xB00: 'mcycle', 0xB02: 'minstret', 0xB80: 'mcycleh',
    0xB82: 'minstreth', 0xC00: 'cycle', 0xC01: 'time', 0xC02: 'instret', 0xC80: 'cycleh', 0xC81: 'timeh',
    0xC82: 'instreth', 0xF11: 'mvendorid', 0xF12: 'marchid', 0xF13: 'mimpid', 0xF14: 'mhartid' };
  const IRQ_CAUSE = 0x8000000B;
  const STEP_LIMIT = 20000000;       // instructions run at once at most, inside one step

  const hex = (v, n) => '0x' + (v >>> 0).toString(16).toUpperCase().padStart(n || 1, '0');

  // Texts of explain(), in French and English (language of the core: Monocore.lang)
  const TEXT = {
    set: ['%1 reçoit %2', '%1 gets %2'],
    calc: ['%1 reçoit %2 = %3', '%1 gets %2 = %3'],
    zero: ['le résultat est perdu : zero vaut toujours 0', 'the result is lost: zero is always 0'],
    nop: ['ne fait rien', 'does nothing'],
    lui: ['%1 reçoit %2 : les 20 bits du haut d\'un nombre, ceux du bas sont à 0', '%1 gets %2: the upper 20 bits of a number, the lower ones are 0'],
    auipc: ['%1 reçoit pc + %2 = %3 : première moitié d\'une adresse, l\'instruction suivante la complète', '%1 gets pc + %2 = %3: first half of an address, the next instruction completes it'],
    half: ['première moitié d\'une adresse, %2, que l\'instruction suivante complète ; %1 reçoit pour l\'instant %3', 'first half of an address, %2, completed by the next instruction; %1 gets %3 for now'],
    jump: ['saute à %1', 'jumps to %1'],
    call: ['appelle %1 ; %2 garde l\'adresse du retour, %3', 'calls %1; %2 keeps the return address, %3'],
    ret: ['fin de la fonction : retourne à l\'adresse gardée dans ra, %1', 'end of the function: returns to the address kept in ra, %1'],
    taken: ['%1 : vrai, saute à %2', '%1: true, jumps to %2'],
    notTaken: ['%1 : faux, continue à l\'instruction suivante', '%1: false, goes on with the next instruction'],
    load: ['%1 reçoit %2 lu en mémoire à %3 : %4', '%1 gets %2 read from memory at %3: %4'],
    store: ['écrit %1 en mémoire à %3 : %2', 'writes %1 to memory at %3: %2'],
    w: ['le mot (4 octets)', 'the word (4 bytes)'], h: ['le demi-mot (2 octets)', 'the half-word (2 bytes)'], b: ['l\'octet', 'the byte'],
    cond: ['%1 reçoit 1 si %2, sinon 0 : %3', '%1 gets 1 if %2, otherwise 0: %3'],
    div0: ['division par 0', 'division by 0'],
    csrRead: ['%1 reçoit le registre système %2 = %3', '%1 gets the system register %2 = %3'],
    csrWrite: ['change le registre système %1', 'changes the system register %1'],
    wfi: ['dort jusqu\'à la prochaine interruption (le début du retour d\'image, un timer…)', 'sleeps until the next interrupt (the start of the vertical blank, a timer…)'],
    asleep: ['le processeur dort et attend une interruption', 'the processor sleeps, waiting for an interrupt'],
    mret: ['fin de l\'interruption : reprend le programme à %1', 'end of the interrupt: goes back to the program at %1'],
    trap: ['provoque une exception : le programme saute à %1', 'raises an exception: the program jumps to %1'],
    fence: ['attend la fin des accès à la mémoire (sans effet ici)', 'waits for the memory accesses to finish (no effect here)'],
    unknown: ['ce n\'est pas une instruction', 'this is not an instruction'],
  };

  class MonocoreDebugger {
    // onFrame(samples): called at the end of each frame, before the next one starts
    constructor(machine, info, onFrame) {
      this.m = machine;
      this.onFrame = onFrame || null;
      this.breakpoints = new Set();
      this.f = null;               // frame in progress (see open)
      this.goal = null;            // where the current step must stop: { pc, sp } or { depth }
      this.hardware = {};          // address -> name of a hardware register (given by the page)
      this.setInfo(info || null);
    }

    // ---------------------------------------------------------------- .dbg file (sdk/tools/dbginfo.py)
    setInfo(info) {
      this.info = info;
      this.code = []; this.data = []; this.byName = new Map();
      this.lineAt = new Map();
      if (!info) return;
      for (const [addr, name, size, kind, own] of info.symbols) {
        const s = { addr: addr >>> 0, name, size, own: !!own };
        (kind === 'f' ? this.code : this.data).push(s);
        if (!this.byName.has(name) || own) this.byName.set(name, s);
      }
      const order = (a, b) => a.addr - b.addr;
      this.code.sort(order); this.data.sort(order);
      for (const [addr, file, line] of info.lines) if (file >= 0) this.lineAt.set(addr, { file, line });
    }

    static lookup(list, a) {       // last symbol at or before a
      let lo = 0, hi = list.length;
      while (lo < hi) { const k = (lo + hi) >> 1; if (list[k].addr <= a) lo = k + 1; else hi = k; }
      return lo ? list[lo - 1] : null;
    }

    // is this address in the program itself (not in the SDK)? Without a .dbg file, everything is
    own(pc) { return !this.info || this.info.ranges.some(([a, b]) => pc >= a && pc < b); }

    sourceLines(file) { const f = this.info.files[file]; if (!f.lines) f.lines = f.text.split(/\r?\n/); return f.lines; }

    labels(a) { return this.code.filter((s) => s.addr === a).map((s) => s.name); }

    // name of an address: label, label+offset, hardware register, or ''
    name(a) {
      a >>>= 0;
      if (this.hardware[a]) return this.hardware[a];
      const rom = a < this.m.romSize, wram = a >= 0x10000000 && a < 0x10020000;
      if (!rom && !wram) return '';
      const c = rom ? MonocoreDebugger.lookup(this.code, a) : null, d = MonocoreDebugger.lookup(this.data, a);
      const s = !c ? d : !d || c.addr > d.addr ? c : d;
      if (!s || (wram && s.addr < 0x10000000)) return '';
      const o = a - s.addr;
      if (s === d && o >= Math.max(s.size, 64)) return '';
      return o ? s.name + '+' + o : s.name;
    }
    address(a) { const n = this.name(a); return n ? n + ' (' + hex(a) + ')' : hex(a); }
    target(a) { return this.name(a) || hex(a); }

    // ---------------------------------------------------------------- running
    // The loops of runFrame() and runUntil() of the core, cut so that they can stop anywhere:
    // f = frame in progress, f.target = end of its line, f.slice = end of the run of the CPU.
    abort() { this.f = null; this.goal = null; this.m.stops = null; this.m.hit = false; }   // the machine was reset or loaded

    get middle() { return this.f !== null; }   // stopped inside a frame

    open() {                       // gets a slice ready; false when a frame has just ended instead
      const m = this.m;
      if (!this.f) this.f = Object.assign(m.frameBegin(), { line: -1, target: null, slice: null, before: 0 });
      const f = this.f;
      while (f.slice === null) {
        if (f.target === null) {
          if (f.line + 1 >= f.total) {
            this.f = null;
            const n = m.frameEnd(f);
            if (this.onFrame) this.onFrame(n);
            return false;
          }
          f.target = m.lineBegin(f, ++f.line);
        }
        if (m.cycles < f.target && !m.halted) { f.before = m.cycles; f.slice = m.sliceEnd(f.target); }
        else { m.lineEnd(f.target); f.target = null; }
      }
      return true;
    }
    close() {
      const f = this.f, m = this.m;
      if (m.cycles >= f.slice || m.halted) { m.sliceDone(f.before); f.slice = null; }
    }

    interrupt() { const m = this.m; return m.irqLine() && !!(m.mie & 0x800) && !!(m.mstatus & 8); }

    // One instruction, or the start of an interrupt, or (asleep) the time up to the next event.
    // Returns true when a frame ended on the way.
    one() {
      const m = this.m;
      let ended = this.ready();
      m.stops = null;
      // as execUntil() does, but on its own: the first instruction of the handler comes with the next step
      if (this.interrupt()) { m.wfi = false; m.trap(IRQ_CAUSE, m.pc, 0); }
      else if (m.wfi && !(m.irqLine() && (m.mie & 0x800))) m.execUntil(this.f.slice);
      else m.execUntil(m.cycles + 1);
      this.close();
      return this.ready() || ended;
    }
    // Handles what is due before the next instruction (end of a line, timers), so that a pending
    // interrupt is known in advance. Returns true when a frame ended.
    ready() { let ended = false; while (!this.open()) ended = true; return ended; }

    // Runs to the end of the frame in progress, or to a breakpoint, or to the goal of a step.
    // Returns 'frame', 'break', 'goal' or 'halt'. from: the instruction at pc runs without a check.
    run(from) {
      const m = this.m, goal = this.goal;
      let ended = false;
      if (from) ended = this.one();
      if (goal && goal.depth !== undefined) {               // up to the end of the function
        for (let n = 0; n < STEP_LIMIT && !ended && !m.halted; n++) {
          if (this.breakpoints.has(m.pc) && !(from && n === 0)) return this.done('break');
          ended = this.leave(goal);
          if (goal.depth < 0) return this.done('goal');
        }
        return m.halted ? this.done('halt') : 'frame';
      }
      const stops = new Set(this.breakpoints);
      if (goal) stops.add(goal.pc);
      while (!ended) {
        if (!this.open()) { ended = true; break; }
        m.stops = stops.size ? stops : null; m.hit = false;
        m.execUntil(this.f.slice);
        m.stops = null;
        this.close();
        if (m.halted) return this.done('halt');
        if (m.hit) {
          m.hit = false;
          if (goal && m.pc === goal.pc && (m.regs[2] >>> 0) >= goal.sp) return this.done('goal');
          if (this.breakpoints.has(m.pc)) return this.done('break');
          ended = this.one();                              // the goal's address, but deeper in the calls
        }
      }
      return 'frame';
    }
    done(why) { this.goal = null; return why; }

    // one instruction while counting the calls: goal.depth < 0 once the function has returned
    leave(goal) {
      const m = this.m, first = this.ready(), irq = this.interrupt(), i = this.fetch(m.pc), asleep = m.wfi;
      const ended = this.one() || first;
      if (!irq && !asleep) goal.depth += this.isCall(i) ? 1 : i === 0x00008067 ? -1 : 0;
      return ended;
    }

    isCall(i) { const op = i & 0x7f; return (op === 0x6f || op === 0x67) && ((i >> 7) & 31) === 1; }

    // Step commands. They return true when the step is finished, false when run() must go on up to the
    // goal (a function called may last several frames).
    stepInto(library) {            // library: also enter the functions of the SDK
      const m = this.m;
      if (m.halted) return true;
      this.ready();
      if (!library && this.own(m.pc)) {
        if (this.interrupt() && !this.own(m.mtvec & ~3)) {   // the SDK's interrupt runs unseen
          const back = m.pc, sp = m.regs[2] >>> 0;
          this.one();
          for (let n = 0; n < STEP_LIMIT && !m.halted && !(m.pc === back && (m.regs[2] >>> 0) === sp); n++) this.one();
          return true;
        }
        const i = this.fetch(m.pc);
        if (this.isCall(i) && !this.own(this.jumpTarget(i, m.pc))) return this.stepOver();
      }
      return this.simple();
    }
    simple() {
      const m = this.m;
      this.one();
      // asleep: up to the interrupt (at most about a second: nothing may ever wake the CPU)
      for (let n = 0; m.wfi && !m.halted && !this.interrupt() && n < 60000; n++) this.one();
      return true;
    }
    stepOver() {
      const m = this.m;
      if (m.halted) return true;
      this.ready();
      if (!this.isCall(this.fetch(m.pc)) || this.interrupt()) return this.stepInto(false);
      this.goal = { pc: (m.pc + 4) >>> 0, sp: m.regs[2] >>> 0 };
      return false;
    }
    stepOut() { if (!this.m.halted) this.goal = { depth: 0 }; return this.m.halted; }

    // From the reset up to main (first instruction of the program without a .dbg file)
    restart() {
      const m = this.m, s = this.byName.get('main');
      this.abort();
      const dip = m.dip; m.reset(); m.dip = dip;
      if (s) for (let n = 0; n < STEP_LIMIT && m.pc !== s.addr && !m.halted; n++) this.one();
    }

    // ---------------------------------------------------------------- instructions
    fetch(pc) { return this.m.read(pc, 4) | 0; }
    jumpTarget(i, pc) {
      if ((i & 0x7f) === 0x6f) return (pc + (((i >> 31) << 20) | (((i >> 12) & 0xff) << 12) | (((i >> 20) & 1) << 11) | (((i >> 21) & 0x3ff) << 1))) >>> 0;
      return ((this.m.regs[(i >> 15) & 31] + (i >> 20)) & ~1) >>> 0;
    }
    static branchTarget(i, pc) {
      return (pc + (((i >> 31) << 12) | (((i >> 7) & 1) << 11) | (((i >> 25) & 0x3f) << 5) | (((i >> 8) & 0xf) << 1))) >>> 0;
    }

    // Text of an instruction, in the usual short forms (li, mv, j, ret, beqz…); null if it is not one
    disassemble(i, pc) {
      const op = i & 0x7f, f3 = (i >> 12) & 7, f7 = i >>> 25, n2 = (i >> 20) & 31;
      const rd = REG[(i >> 7) & 31], rs1 = REG[(i >> 15) & 31], rs2 = REG[n2], imm = i >> 20;
      const t = (name, ...args) => name.padEnd(6) + ' ' + args.join(', ');
      switch (op) {
        case 0x37: return t('lui', rd, hex(i >>> 12));
        case 0x17: return t('auipc', rd, hex(i >>> 12));
        case 0x6f: {
          const to = this.target(this.jumpTarget(i, pc));
          return rd === 'zero' ? t('j', to) : rd === 'ra' ? t('jal', to) : t('jal', rd, to);
        }
        case 0x67:
          if (f3) return null;
          if (i === 0x00008067) return 'ret';
          if (rd === 'zero') return imm ? t('jr', imm + '(' + rs1 + ')') : t('jr', rs1);
          return rd === 'ra' ? t('jalr', imm + '(' + rs1 + ')') : t('jalr', rd, imm + '(' + rs1 + ')');
        case 0x63: {
          const name = ['beq', 'bne', null, null, 'blt', 'bge', 'bltu', 'bgeu'][f3];
          if (!name) return null;
          const to = this.target(MonocoreDebugger.branchTarget(i, pc));
          if (rs2 === 'zero' && f3 < 6) return t(name + 'z', rs1, to);
          if (rs1 === 'zero' && f3 === 4) return t('bgtz', rs2, to);
          if (rs1 === 'zero' && f3 === 5) return t('blez', rs2, to);
          return t(name, rs1, rs2, to);
        }
        case 0x03: { const name = ['lb', 'lh', 'lw', null, 'lbu', 'lhu'][f3]; return name ? t(name, rd, imm + '(' + rs1 + ')') : null; }
        case 0x23: { const name = ['sb', 'sh', 'sw'][f3]; return name ? t(name, rs2, this.storeOffset(i) + '(' + rs1 + ')') : null; }
        case 0x13:
          switch (f3) {
            case 0:
              if (i === 0x13) return 'nop';
              return rs1 === 'zero' ? t('li', rd, imm) : imm === 0 ? t('mv', rd, rs1) : t('addi', rd, rs1, imm);
            case 1: return f7 ? null : t('slli', rd, rs1, n2);
            case 2: return t('slti', rd, rs1, imm);
            case 3: return imm === 1 ? t('seqz', rd, rs1) : t('sltiu', rd, rs1, imm);
            case 4: return imm === -1 ? t('not', rd, rs1) : t('xori', rd, rs1, imm);
            case 5: return f7 === 0x20 ? t('srai', rd, rs1, n2) : f7 ? null : t('srli', rd, rs1, n2);
            case 6: return t('ori', rd, rs1, imm);
            default: return t('andi', rd, rs1, imm);
          }
        case 0x33: {
          if (f7 === 1) return t(['mul', 'mulh', 'mulhsu', 'mulhu', 'div', 'divu', 'rem', 'remu'][f3], rd, rs1, rs2);
          if (f7 === 0x20) return f3 === 5 ? t('sra', rd, rs1, rs2) : f3 ? null : rs1 === 'zero' ? t('neg', rd, rs2) : t('sub', rd, rs1, rs2);
          if (f7) return null;
          if (f3 === 3 && rs1 === 'zero') return t('snez', rd, rs2);
          if (f3 === 2 && rs2 === 'zero') return t('sltz', rd, rs1);
          if (f3 === 2 && rs1 === 'zero') return t('sgtz', rd, rs2);
          return t(['add', 'sll', 'slt', 'sltu', 'xor', 'srl', 'or', 'and'][f3], rd, rs1, rs2);
        }
        case 0x0f: return 'fence';
        case 0x73: {
          if (f3 === 0) return { 0x30200073: 'mret', 0x10500073: 'wfi', 0x00000073: 'ecall', 0x00100073: 'ebreak' }[i] || null;
          if (f3 === 4) return null;
          const csr = CSR[i >>> 20] || hex(i >>> 20), src = f3 & 4 ? String((i >> 15) & 31) : rs1, k = f3 & 3, z = f3 & 4 ? 'i' : '';
          if (k === 2 && src === 'zero') return t('csrr', rd, csr);
          if (rd === 'zero') return t(['', 'csrw', 'csrs', 'csrc'][k] + z, csr, src);
          return t(['', 'csrrw', 'csrrs', 'csrrc'][k] + z, rd, csr, src);
        }
      }
      return null;
    }
    storeOffset(i) { return ((i >> 25) << 5) | ((i >> 7) & 31); }

    // Memory access of the instruction at pc, before it runs: { addr, size, write } or null
    access(pc) {
      const i = this.fetch(pc), op = i & 0x7f, f3 = (i >> 12) & 7;
      if (op !== 0x03 && op !== 0x23) return null;
      const write = op === 0x23;
      return { addr: (this.m.regs[(i >> 15) & 31] + (write ? this.storeOffset(i) : i >> 20)) >>> 0, size: 1 << (f3 & 3), write };
    }

    // What the instruction at pc is about to do, with the values of the registers, in a sentence
    explain() {
      const m = this.m, x = m.regs, pc = m.pc, i = this.fetch(pc);
      const say = (key, ...a) => TEXT[key][m.constructor.lang === 'en' ? 1 : 0].replace(/%(\d)/g, (_, k) => a[k - 1]);
      const num = (v) => (Math.abs(v) < 1000000 ? String(v).replace('-', '−') : hex(v, 8));
      if (m.wfi) return say('asleep');
      if (this.disassemble(i, pc) === null) return say('unknown');
      const op = i & 0x7f, f3 = (i >> 12) & 7, f7 = i >>> 25, n1 = (i >> 15) & 31, n2 = (i >> 20) & 31, nd = (i >> 7) & 31;
      const rd = REG[nd], imm = i >> 20, a = x[n1], b = x[n2];
      const reg = (n) => (n ? REG[n] + ' (' + num(x[n]) + ')' : '0');
      const minus = (v) => (v < 0 ? ' − ' + num(-v) : ' + ' + num(v));
      const put = (text, v) => (nd ? say('calc', rd, text, num(v)) : say('zero'));
      switch (op) {
        case 0x37: return say('lui', rd, hex(i & 0xfffff000));
        case 0x17: {
          // la, call, or a load: the next instruction adds the low part to this register
          const next = this.fetch(pc + 4), op2 = next & 0x7f, high = (pc + (i & 0xfffff000)) | 0;
          if (((next >> 15) & 31) === nd && (op2 === 0x67 || op2 === 0x03 || (op2 === 0x13 && !(next & 0x7000)))) return say('half', rd, this.address(high + (next >> 20)), (high >>> 0) < 0x1000000 ? hex(high) : hex(high, 8));
          return say('auipc', rd, hex(i & 0xfffff000), hex(high));
        }
        case 0x6f: case 0x67: {
          const to = this.jumpTarget(i, pc);
          if (i === 0x00008067) return say('ret', this.address(to));
          return nd ? say('call', this.address(to), rd, hex(pc + 4)) : say('jump', this.address(to));
        }
        case 0x63: {
          const u = f3 >= 6, p = u ? a >>> 0 : a, q = u ? b >>> 0 : b;
          const yes = [p === q, p !== q, 0, 0, p < q, p >= q, p < q, p >= q][f3], sign = ['=', '≠', '', '', '<', '≥', '<', '≥'][f3];
          const side = (n, v) => (n ? REG[n] + ' (' + (u ? v : num(v)) + ')' : '0');
          return say(yes ? 'taken' : 'notTaken', side(n1, p) + ' ' + sign + ' ' + side(n2, q), this.address(MonocoreDebugger.branchTarget(i, pc)));
        }
        case 0x03: case 0x23: {
          const { addr, size, write } = this.access(pc), what = say(size === 4 ? 'w' : size === 2 ? 'h' : 'b');
          if (write) return say('store', what + (n2 ? ' ' + (m.constructor.lang === 'en' ? 'of ' : 'de ') + REG[n2] : ''), n2 === 1 && size === 4 ? this.address(b >>> 0) : num(size === 4 ? b : b & (size === 2 ? 0xffff : 0xff)), this.address(addr));
          let v = m.read(addr, size);
          if (f3 === 0) v = (v << 24) >> 24; else if (f3 === 1) v = (v << 16) >> 16;
          return say('load', rd, what, this.address(addr), nd === 1 ? this.address(v >>> 0) : num(v));
        }
        case 0x13:
          if (i === 0x13) return say('nop');
          switch (f3) {
            case 0: {
              const v = (a + imm) | 0;
              if (!n1) return say('set', rd, num(imm));
              if (!imm) return say('set', rd, reg(n1));
              // second half of an address (after auipc): what is there
              const name = (this.fetch(pc - 4) & 0x7f) === 0x17 ? this.name(v) : '';
              return put(reg(n1) + minus(imm), v) + (name ? ' (' + name + ')' : '');
            }
            case 1: return put(reg(n1) + ' × ' + (2 ** n2), a << n2);
            case 2: return say('cond', rd, reg(n1) + ' < ' + num(imm), a < imm ? 1 : 0);
            case 3: return imm === 1 ? say('cond', rd, reg(n1) + ' = 0', a === 0 ? 1 : 0) : say('cond', rd, REG[n1] + ' (' + (a >>> 0) + ') < ' + (imm >>> 0), (a >>> 0) < (imm >>> 0) ? 1 : 0);
            case 4: return put(imm === -1 ? 'not ' + reg(n1) : reg(n1) + ' xor ' + num(imm), a ^ imm);
            case 5: return i & 0x40000000 ? put(reg(n1) + ' ÷ ' + (2 ** n2), a >> n2) : put(reg(n1) + ' >> ' + n2, (a >>> n2) | 0);
            case 6: return put(reg(n1) + ' or ' + num(imm), a | imm);
            default: return put(reg(n1) + ' and ' + num(imm), a & imm);
          }
        case 0x33: {
          const two = (s) => reg(n1) + ' ' + s + ' ' + reg(n2);
          const shift = (s) => reg(n1) + ' ' + s + ' ' + REG[n2] + ' (' + (b & 31) + ')';   // only 5 bits count
          if (f7 === 1) {
            if (f3 >= 4 && b === 0) return say('div0');
            const A = BigInt(f3 === 3 || f3 === 5 || f3 === 7 ? a >>> 0 : a), B = BigInt(f3 === 2 || f3 === 3 || f3 === 5 || f3 === 7 ? b >>> 0 : b);
            const v = f3 === 0 ? A * B : f3 < 4 ? (A * B) >> 32n : f3 < 6 ? A / B : A % B;
            return put(two(['×', '×', '×', '×', '÷', '÷', 'mod', 'mod'][f3]) + (f3 && f3 < 4 ? ' ÷ 2^32' : ''), Number(BigInt.asIntN(32, v)));
          }
          switch (f3) {
            case 0: return f7 ? put(two('−'), (a - b) | 0) : put(two('+'), (a + b) | 0);
            case 1: return put(shift('<<'), a << (b & 31));
            case 2: return say('cond', rd, two('<'), a < b ? 1 : 0);
            case 3: return n1 ? say('cond', rd, REG[n1] + ' (' + (a >>> 0) + ') < ' + REG[n2] + ' (' + (b >>> 0) + ')', (a >>> 0) < (b >>> 0) ? 1 : 0) : say('cond', rd, reg(n2) + ' ≠ 0', b ? 1 : 0);
            case 4: return put(two('xor'), a ^ b);
            case 5: return put(shift('>>'), f7 ? a >> (b & 31) : (a >>> (b & 31)) | 0);
            case 6: return put(two('or'), a | b);
            default: return put(two('and'), a & b);
          }
        }
        case 0x0f: return say('fence');
        case 0x73: {
          if (i === 0x10500073) return say('wfi');
          if (i === 0x30200073) return say('mret', this.address(m.mepc));
          if (f3 === 0) return say('trap', this.address(m.mtvec));
          const csr = CSR[i >>> 20] || hex(i >>> 20);
          return nd ? say('csrRead', rd, csr, hex(m.csrRead(i >>> 20))) : say('csrWrite', csr);
        }
      }
      return '';
    }
  }

  MonocoreDebugger.REG = REG;
  MonocoreDebugger.hex = hex;
  root.MonocoreDebugger = MonocoreDebugger;
  if (typeof module !== 'undefined' && module.exports) module.exports = MonocoreDebugger;
})(typeof window !== 'undefined' ? window : globalThis);
