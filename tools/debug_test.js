#!/usr/bin/env node
// The debugger (sim/debug.js) must not change what a program does: the same frames are run by runFrame(),
// one instruction at a time, with breakpoints, and with steps; states, pictures and sound must be the same.
// node tools/debug_test.js rom.mnc frames
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const M = require(path.join(__dirname, '../sim/core.js')), D = require(path.join(__dirname, '../sim/debug.js'));
const rom = process.argv[2], frames = +process.argv[3] || 60;
const bytes = new Uint8Array(fs.readFileSync(rom));
const pad = (f) => (f % 37 < 5 ? 0x10 : f % 53 < 3 ? 0x01 : f % 11 === 0 ? 0x400 : 0);

function machine() { const m = new M(bytes); m.text = ''; m.onDebug = (c) => { m.text += c; }; m.onError = () => {}; return m; }
function digest(m, n) {
  const h = crypto.createHash('md5');
  h.update(m.saveState()); h.update(Buffer.from(m.audioI.buffer, 0, n * 4)); h.update(m.text);
  return h.digest('hex');
}
const ref = [];
const a = machine(), seen = new Map();
for (let f = 0; f < frames; f++) { a.inputs[0] = pad(f); const n = a.runFrame(); ref.push(digest(a, n)); seen.set(a.pc, 1); }

function check(name, drive) {
  const m = machine();
  let f = 0, bad = -1;
  const d = new D(m, null, (n) => { if (f < frames && digest(m, n) !== ref[f] && bad < 0) bad = f; f++; m.inputs[0] = pad(f); });
  m.inputs[0] = pad(0);
  const count = drive(d, m, () => f < frames);
  console.log(`${path.basename(rom)} ${name}: ${bad < 0 ? 'identical' : 'DIFFERENT at frame ' + bad} (${frames} frames, ${count})`);
  if (bad >= 0) process.exitCode = 1;
}
check('one by one', (d, m, more) => { let n = 0; while (more()) { d.one(); n++; } return n + ' steps'; });
check('breakpoints', (d, m, more) => {
  for (const pc of seen.keys()) d.breakpoints.add(pc);
  let n = 0, from = false;
  while (more()) { const r = d.run(from); from = r === 'break'; if (from) n++; }
  return n + ' stops';
});
check('steps', (d, m, more) => {
  let n = 0, calls = 0, outs = 0;
  while (more()) {
    // the first call (main) is entered; then one in three is entered and left at once, the others are run in one step
    const call = d.isCall(d.fetch(m.pc)), enter = call && ++calls % 3 === 1;
    let done = enter ? d.stepInto(true) : call ? d.stepOver() : d.stepInto(false);
    if (enter && calls > 1) { done = d.stepOut(); outs++; }
    n++;
    if (!done) { let from = true; while (more() && d.run(from) === 'frame') from = false; d.goal = null; }
  }
  return `${n} steps, ${outs} functions left`;
});
