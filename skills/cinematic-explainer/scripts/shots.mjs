#!/usr/bin/env node
/* Screenshot every beat of a built film and check it: shader or script errors, black frames, narration files that do not load.

   node shots.mjs dist/ [--out dist/shots] [--w 1280 --h 720] [--sub 6] [--at 0.6]

   Each beat is captured at --at of its length (default 0.6, when the caption and camera have settled),
   with --sub jittered subframes. Writes <scene>-<beat>.jpg and report.json; exits 1 if anything failed. */
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve, dirname} from 'node:path';
import {statSync, existsSync} from 'node:fs';
import {openFilm, dataUrlBuffer} from './headless.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const target = args.find((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--'))) || 'dist';
const W = +opt('--w', 1280), H = +opt('--h', 720), SUB = +opt('--sub', 6), AT = +opt('--at', .6);
const base = existsSync(target) && statSync(target).isDirectory() ? resolve(target) : dirname(resolve(target));
const out = resolve(opt('--out', join(base, 'shots'))); mkdirSync(out, {recursive: true});

const {browser, page, info, log} = await openFilm(target, {w: W, h: H});
const report = {title: info.title, renderer: info.gpu, duration: info.duration, shots: [], audio: [], errors: [], black: []};
if (!info.ready) { report.errors.push(`film did not start: ${info.error}`); }
else {
  if (/swiftshader|llvmpipe|software/i.test(info.gpu)) console.warn(`warning: software renderer (${info.gpu}); frames are right but slow.`);
  for (const b of info.beats) {
    const T = b.start + Math.min(b.dur * AT, b.dur - .3), name = `${b.id}-${b.beat + 1}`;
    const r = await page.evaluate(async ([T, SUB]) => {
      __film.renderAt(T, SUB); const url = __film.frame('image/jpeg', .9);
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = 96; c.height = 54; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 96, 54);
      const d = x.getImageData(0, 0, 96, 54).data; let max = 0, sum = 0;
      for (let i = 0; i < d.length; i += 4) { const l = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; sum += l; if (l > max) max = l; }
      return {url, max, mean: sum / (d.length / 4)};
    }, [T, SUB]);
    writeFileSync(join(out, name + '.jpg'), dataUrlBuffer(r.url));
    const shot = {beat: name, t: +T.toFixed(2), mean: +r.mean.toFixed(1), max: Math.round(r.max)};
    report.shots.push(shot);
    if (r.max < 24) report.black.push(name);   // nothing brighter than near-black: the scene or its caption failed to draw
    process.stdout.write(`${name.padEnd(18)} t=${T.toFixed(1).padStart(6)}  mean ${shot.mean.toString().padStart(5)}  max ${String(shot.max).padStart(3)}\n`);
  }
  // Narration files: each must load and be about as long as the storyboard says.
  for (const b of info.beats.filter(b => b.audio)) {
    const r = await page.evaluate(src => new Promise(ok => { const a = new Audio(src); const t = setTimeout(() => ok({err: 'timeout'}), 8000);
      a.onloadedmetadata = () => { clearTimeout(t); ok({dur: a.duration}); }; a.onerror = () => { clearTimeout(t); ok({err: 'could not load'}); }; }), b.audio);
    report.audio.push({beat: `${b.id}-${b.beat + 1}`, src: b.audio, ...r});
    if (r.err) report.errors.push(`audio ${b.audio}: ${r.err}`);
    else if (r.dur > b.dur) report.errors.push(`audio ${b.audio} is ${r.dur.toFixed(2)} s but its beat is ${b.dur.toFixed(2)} s (run narrate.mjs, then build.mjs)`);
  }
}
const pageErrors = log.filter(l => !/^warning/.test(l));
report.errors.push(...(info.errors || []), ...pageErrors);
report.warnings = log.filter(l => /^warning/.test(l));
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
await browser.close();

console.log(`\n${report.shots.length} shots -> ${out}`);
if (report.audio.length) console.log(`${report.audio.filter(a => !a.err).length}/${report.audio.length} narration files load`);
if (report.black.length) console.log(`BLACK: ${report.black.join(', ')}`);
for (const e of report.errors) console.log(`ERROR: ${e}`);
process.exit(report.errors.length || report.black.length ? 1 : 0);
