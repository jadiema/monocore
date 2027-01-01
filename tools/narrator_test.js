#!/usr/bin/env node
// The narrator (sim/narrator.js) only reads the machine: with its comments on every step, in French and in
// English, the frames must stay the same as with runFrame(). Also looks for holes in its texts.
// node tools/narrator_test.js rom.mnc frames [-v: prints the journal]
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const M = require('../sim/core.js'), D = require('../sim/debug.js'), N = require('../sim/narrator.js');
const rom = process.argv[2], frames = +process.argv[3] || 10, verbose = process.argv[4] === '-v';
const bytes = new Uint8Array(fs.readFileSync(rom)), dbg = rom.replace(/\.mnc$/, '.dbg');
const info = fs.existsSync(dbg) ? JSON.parse(fs.readFileSync(dbg, 'utf8')) : null;
const pad = (f) => (f % 7 < 2 ? 0x10 : f % 5 < 2 ? 0x01 : f % 11 === 0 ? 0x400 : 0);
const digest = (m) => crypto.createHash('md5').update(m.saveState()).digest('hex');
const make = () => { const m = new M(bytes); m.onDebug = m.onError = () => {}; m.inputs[0] = pad(0); return m; };
const a = make(), ref = [];
for (let f = 0; f < frames; f++) { a.inputs[0] = pad(f); a.runFrame(); ref.push(digest(a)); }

let bad = 0, steps = 0, f = 0;
const kinds = {}, m = make(), d = new D(m, info, () => { if (f < frames && digest(m) !== ref[f]) bad++; f++; m.inputs[0] = pad(f); }), n = new N(d);
const main = d.byName.get('main');
if (main) while (m.pc !== main.addr && f < frames) d.one();
while (f < frames && !m.halted) {
  M.lang = !verbose && steps & 1 ? 'en' : 'fr';
  d.ready();
  const notes = n.notes(), e = n.before(), library = !verbose && steps % 9 === 0;
  let done = d.stepInto(library);
  if (!done) { let from = true; while (d.run(from) === 'frame' && f < frames) from = false; }
  n.after(e); steps++;
  for (const x of notes) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
  const all = [e.code, e.text, ...notes.map((x) => x.text), ...e.results].join(' | ');
  if (/undefined|NaN|%\d|\[object/.test(all)) { bad++; console.log('HOLE', all); if (bad > 20) break; }
  if (verbose) console.log([e.code + '   ' + e.text, ...notes.map((x) => '     [' + x.kind + '] ' + x.text), ...e.results.map((x) => '     -> ' + x)].join('\n'));
}
console.log(`${path.basename(rom)} narrator: ${bad ? 'FAIL' : 'identical'} (${f} frames, ${steps} steps, ${JSON.stringify(kinds)})`);
if (bad) process.exitCode = 1;
