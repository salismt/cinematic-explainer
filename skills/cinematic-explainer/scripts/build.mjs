#!/usr/bin/env node
// Usage: node build.mjs path/to/storyboard.json [--out dir]
// Writes one self-contained index.html (engine + only the archetypes and overlays used + storyboard) and copies narration audio.
import {readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync} from 'node:fs';
import {join, resolve, basename} from 'node:path';
import {ENGINE, ARCH_DIR, OVERLAY_DIR, loadStoryboard, validate, resolveLook, resolveProps} from './lib.mjs';

const args = process.argv.slice(2);
const path = args.find(a => !a.startsWith('--'));
if (!path) { console.error('usage: node build.mjs storyboard.json [--out dir]'); process.exit(2); }
const {sb, dir} = loadStoryboard(path);
const oi = args.indexOf('--out'), out = resolve(oi >= 0 ? args[oi + 1] : join(dir, 'dist'));

const {errors} = validate(sb, dir);
if (errors.length) { for (const e of errors) console.log(`ERROR ${e}`); console.log('Fix the storyboard (node validate.mjs) before building.'); process.exit(1); }

mkdirSync(out, {recursive: true});
const files = [];
for (const sc of sb.scenes) {
  const f = sc.custom ? resolve(dir, sc.custom) : join(ARCH_DIR, sc.archetype + '.js');
  if (!files.includes(f)) files.push(f);
}
for (const t of new Set(sb.scenes.flatMap(sc => sc.beats.flatMap(b => (b.overlays || []).map(o => o.type))))) {
  const f = join(OVERLAY_DIR, t + '.js'); if (existsSync(f)) files.push(f);   // others come from customOverlays
}
for (const f of sb.customOverlays || []) files.push(resolve(dir, f));
// Copy narration audio and rewrite paths relative to the built page; resolve the look preset and props.
const sbOut = resolveProps(JSON.parse(JSON.stringify(sb)));
sbOut.look = resolveLook(sb);
let audio = 0;
for (const sc of sbOut.scenes) for (const b of sc.beats) {
  if (!b.audio) continue;
  const src = resolve(dir, b.audio);
  if (!existsSync(src)) { delete b.audio; continue; }
  mkdirSync(join(out, 'audio'), {recursive: true});
  const name = basename(src); copyFileSync(src, join(out, 'audio', name)); b.audio = 'audio/' + name; audio++;
}
const look = Object.assign({bg: '#030405', text: '#eef1f6', dim: '#98a1b0', line: '#222730', accent: '#ffb347'}, sbOut.look);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = {
  TITLE: esc(sb.title), ARIA: esc(`Film: ${sb.title}. ${sb.subtitle || ''}`.trim()),
  BG: look.bg, TEXT: look.text, DIM: look.dim, LINE: look.line, ACCENT: look.accent,
  STORYBOARD: JSON.stringify(sbOut).replace(/</g, '\\u003c'),
  ENGINE: readFileSync(join(ENGINE, 'engine.js'), 'utf8').replace(/<\/script/gi, '<\\/script'),
  ARCHETYPES: files.map(f => readFileSync(f, 'utf8')).join('\n').replace(/<\/script/gi, '<\\/script'),
};
const html = readFileSync(join(ENGINE, 'template.html'), 'utf8').replace(/\{\{([A-Z]+)\}\}/g, (m, k) => (k in fill ? fill[k] : m));
writeFileSync(join(out, 'index.html'), html);
console.log(`built ${join(out, 'index.html')} (${Math.round(html.length / 1024)} KB, ${files.length} archetype and overlay file(s), ${audio} audio file(s))`);
