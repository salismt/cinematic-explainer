// Shared helpers for the cinematic-explainer scripts: load a storyboard, list archetypes, validate.
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import journey from './formats/journey.mjs';
import question from './formats/question.mjs';

export const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ENGINE = join(SKILL, 'engine');
export const ARCH_DIR = join(ENGINE, 'archetypes');
export const OVERLAY_DIR = join(ENGINE, 'overlays');

/* Story formats: storyboard `format` picks the rules the validator applies. Add one: write formats/<name>.mjs and import it here. */
export const STORY_FORMATS = {journey, question};
/* Look presets: `look.preset` fills in any look field the storyboard does not set. */
export const LOOK_PRESETS = {
  diorama: {bg: '#070403', text: '#efe9e3', dim: '#9a918a', line: '#3a2a22', accent: '#ff6a2b', accentText: '#ff8a4f', captions: 'subtitle', hud: 'label',
    grade: {bloom: .5, vignette: .38, grain: .03, ca: .001}},
};
const OVERLAY_TEXT = ['text', 'value', 'from', 'prefix', 'suffix', 'label', 'source', 'title', 'items', 'add', 'by'];   // what an overlay shows on screen
export const CAPTION_MODES = ['panel', 'subtitle', 'none'];
export const HUD_MODES = ['panel', 'label', 'none'];

export const ENTERS = ['fade', 'lid', 'warp', 'cut'];
export const ROOMS = ['silence', 'hum', 'server', 'machine', 'wind', 'room', 'city', 'space', 'water', 'glass'];
export const CUES = ['none', 'tick', 'whoosh', 'lid', 'bell', 'chime', 'pulse', 'beam', 'fill', 'rise', 'sub', 'thud'];
export const FORMATS = ['none', 'clock', 'duration', 'year', 'number'];
export const TTS_VOICES = ['buttery', 'airy', 'glassy', 'rounded'];
export const WPM = 150;
export const BRIEF_FIELDS = ['theme', 'audience', 'message', 'duration', 'voice'];
const BRIEF_ASK = {
  theme: 'the look and mood, and the accent colour',
  audience: 'who will watch it and what they already know',
  message: 'the one sentence the viewer should leave with',
  duration: 'the target length in seconds',
  voice: 'the narrator character: who is speaking, how, at what pace',
};
const CHARS_PER_LINE = 84;   // IBM Plex Sans 29 px across the 1300 px caption measure
const MAX_CAPTION_WORDS = 28;

export function builtinArchetypes() {
  return readdirSync(ARCH_DIR).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
}
export function builtinOverlays() {
  return readdirSync(OVERLAY_DIR).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
}
/* Overlay names a custom file registers with Film.overlay('name', ...). */
export function customOverlayNames(sb, dir) {
  return (sb.customOverlays || []).filter(f => existsSync(resolve(dir, f)))
    .flatMap(f => [...readFileSync(resolve(dir, f), 'utf8').matchAll(/Film\.overlay\(\s*['"]([\w-]+)['"]/g)].map(m => m[1]));
}
export function resolveLook(sb) {
  const look = sb.look || {}, pre = LOOK_PRESETS[look.preset] || {};
  return Object.assign({}, pre, look, {grade: Object.assign({}, pre.grade, look.grade)});
}
/* Replace each diorama object's `prop` with a copy of the named entry in storyboard `props`. */
export function resolveProps(sb) {
  const props = sb.props || {};
  for (const sc of sb.scenes || []) for (const ob of (sc.params && sc.params.objects) || [])
    if (ob.prop && props[ob.prop]) ob.parts = JSON.parse(JSON.stringify(props[ob.prop].parts || []));
  return sb;
}

export function loadStoryboard(path) {
  const abs = resolve(path);
  const sb = JSON.parse(readFileSync(abs, 'utf8'));
  return {sb, abs, dir: dirname(abs)};
}

export function speechSeconds(text) { return text ? text.trim().split(/\s+/).length / WPM * 60 : 0; }
export function beatDur(b) { return Math.max(b.minDur || 5, (b.narrationDur || speechSeconds(b.narration)) + 1.2); }
const TRDUR = {fade: 1.3, lid: 1.8, warp: 1.3, cut: .02};
export function totalSeconds(sb) {
  return sb.scenes.reduce((t, sc, i) => t + (i ? TRDUR[sc.enter || 'fade'] || 1.3 : 0) + sc.beats.reduce((a, b) => a + beatDur(b), 0), 0);
}

export function captionLines(text) {
  return String(text).split('\n').reduce((n, para) => n + Math.max(1, Math.ceil(para.length / CHARS_PER_LINE)), 0);
}

/* Returns {errors: [...], warnings: [...]}; each entry is "where: message". */
export function validate(sb, dir) {
  const errors = [], warnings = [];
  const E = (w, m) => errors.push(`${w}: ${m}`), Wn = (w, m) => warnings.push(`${w}: ${m}`);
  const known = new Set(builtinArchetypes());
  if (!sb || typeof sb !== 'object') { E('storyboard', 'not a JSON object'); return {errors, warnings}; }
  if (!sb.title || typeof sb.title !== 'string') E('title', 'missing');
  const br = sb.brief;
  if (!br || typeof br !== 'object') E('brief', 'missing: ask the owner the intake questions (SKILL.md step 1) and record the answers');
  else {
    for (const k of BRIEF_FIELDS) if (!br[k] || (typeof br[k] === 'string' && !br[k].trim())) E(`brief.${k}`, `missing: ask the owner (${BRIEF_ASK[k]})`);
    if (br.duration !== undefined && !(Number(br.duration) > 0)) E('brief.duration', 'must be the target length in seconds');
    if (br.references !== undefined && !Array.isArray(br.references)) E('brief.references', 'must be a list (empty when there are none)');
  }
  const form = STORY_FORMATS[sb.format || 'journey'];
  if (!form) { E('format', `"${sb.format}" is not one of ${Object.keys(STORY_FORMATS).join(', ')}`); return {errors, warnings}; }
  if (form.needsUnit && (!sb.unit || !sb.unit.label)) E('unit', 'missing unit.label (the human-sized unit the film lives inside)');
  const look = sb.look || {};
  if (look.preset && !LOOK_PRESETS[look.preset]) E('look.preset', `"${look.preset}" is not one of ${Object.keys(LOOK_PRESETS).join(', ')}`);
  const lk = resolveLook(sb);
  if (!CAPTION_MODES.includes(lk.captions || 'panel')) E('look.captions', `"${lk.captions}" is not one of ${CAPTION_MODES.join(', ')}`);
  if (!HUD_MODES.includes(lk.hud || 'panel')) E('look.hud', `"${lk.hud}" is not one of ${HUD_MODES.join(', ')}`);
  for (const f of sb.customOverlays || []) if (!existsSync(resolve(dir, f))) E('customOverlays', `file not found: ${f}`);
  const overlays = new Set([...builtinOverlays(), ...customOverlayNames(sb, dir)]);
  const fmt = (sb.counter && sb.counter.format) || 'none';
  if (!FORMATS.includes(fmt)) E('counter.format', `"${fmt}" is not one of ${FORMATS.join(', ')}`);
  if (sb.voice && sb.voice.tts && !TTS_VOICES.includes(sb.voice.tts)) E('voice.tts', `"${sb.voice.tts}" is not one of ${TTS_VOICES.join(', ')}`);
  const sources = new Set();
  (sb.sources || []).forEach((s, i) => {
    if (!s.id) E(`sources[${i}]`, 'missing id'); else if (sources.has(s.id)) E(`sources[${i}]`, `duplicate id "${s.id}"`); else sources.add(s.id);
    if (!s.cite && !s.url) E(`sources.${s.id || i}`, 'needs cite or url');
  });
  if (!Array.isArray(sb.scenes) || !sb.scenes.length) { E('scenes', 'needs at least one scene'); return {errors, warnings}; }
  const ids = new Set();
  sb.scenes.forEach((sc, i) => {
    const w = `scene ${sc.id || i}`;
    if (!sc.id || !/^[a-z][a-z0-9]*$/.test(sc.id)) E(w, 'id must be lowercase letters and digits, starting with a letter');
    else if (ids.has(sc.id)) E(w, 'duplicate id'); else ids.add(sc.id);
    if (sc.custom) {
      if (!existsSync(resolve(dir, sc.custom))) E(w, `custom archetype file not found: ${sc.custom}`);
    } else if (!known.has(sc.archetype)) E(w, `unknown archetype "${sc.archetype}" (known: ${[...known].join(', ')}; or give "custom": "file.js")`);
    if (sc.enter && !ENTERS.includes(sc.enter)) E(w, `enter "${sc.enter}" is not one of ${ENTERS.join(', ')}`);
    if (sc.room && typeof sc.room === 'string' && !ROOMS.includes(sc.room)) E(w, `room "${sc.room}" is not one of ${ROOMS.join(', ')}`);
    if (!Array.isArray(sc.beats) || !sc.beats.length) { E(w, `needs 1 to ${form.maxBeats} beats`); return; }
    if (sc.beats.length > form.maxBeats) E(w, `${sc.beats.length} beats (max ${form.maxBeats}; split the scene)`);
    for (const ob of (sc.params && sc.params.objects) || []) if (ob.prop && !(sb.props || {})[ob.prop]) E(w, `object ${ob.id || '?'} uses prop "${ob.prop}", which is not in props`);
    if (sc.archetype === 'diorama') {   // the shader holds 24 parts and 16 flow dots; more would be dropped without a word
      const parts = ((sc.params && sc.params.objects) || []).reduce((n, ob) => n + ((ob.prop ? ((sb.props || {})[ob.prop] || {}).parts : ob.parts) || []).length, 0);
      const dots = ((sc.params && sc.params.flows) || []).reduce((n, f) => n + (f.count || 3), 0);
      if (parts > 24) E(w, `${parts} diorama parts (max 24; use repeat, or split the scene)`);
      if (dots > 16) E(w, `${dots} flow dots (max 16)`);
    }
    if (sc.archetype !== 'void-type' && !sc.place) Wn(w, 'no place label for the HUD');
    if (sc.archetype === 'chart2d' && /\d/.test(JSON.stringify(sc.params || {})) && !sc.beats.some(b => (b.sources || []).length)) Wn(w, 'chart data has numbers but no beat cites a source');
    sc.beats.forEach((b, j) => {
      const bw = `${w} beat ${j + 1}`;
      if (!b.caption) { if (lk.captions !== 'none') E(bw, 'missing caption'); }
      else {
        const lines = captionLines(b.caption), words = b.caption.trim().split(/\s+/).length;
        if (lines > 2) E(bw, `caption is ${lines} lines (max 2)`);
        if (words > MAX_CAPTION_WORDS) E(bw, `caption is ${words} words (max ${MAX_CAPTION_WORDS})`);
      }
      if (!b.narration) Wn(bw, 'no narration (the beat will be silent)');
      else if (b.narration.split(/\s+/).length > 120) Wn(bw, `narration is ${b.narration.split(/\s+/).length} words; over 120 makes a long beat`);
      (b.overlays || []).forEach((o, k) => { if (!overlays.has(o.type)) E(`${bw} overlay ${k + 1}`, `unknown type "${o.type}" (known: ${[...overlays].join(', ')}; or add a file to customOverlays)`); });
      const text = [b.caption, b.narration, b.equation, b.sub, ...(b.overlays || []).flatMap(o => OVERLAY_TEXT.map(k => o[k]).filter(v => v !== undefined).map(String))].filter(Boolean).join(' ');
      if (/\d/.test(text)) {
        const cited = (b.sources || []).filter(id => sources.has(id));
        const bad = (b.sources || []).filter(id => !sources.has(id));
        if (bad.length) E(bw, `unknown source id ${bad.map(x => `"${x}"`).join(', ')}`);
        else if (!cited.length) E(bw, 'contains a number but cites no source (add "sources": ["id"])');
      }
      if (b.cue && !CUES.includes(b.cue)) E(bw, `cue "${b.cue}" is not one of ${CUES.join(', ')}`);
      if (b.equation && (b.equation.split('{').length !== b.equation.split('}').length)) E(bw, 'equation has unbalanced braces');
      if (b.audio && !existsSync(resolve(dir, b.audio))) E(bw, `audio file not found: ${b.audio} (run narrate.mjs again)`);
    });
  });
  const n = sb.scenes.length, total = totalSeconds(sb);
  if (n < form.scenes[0] || n > form.scenes[1]) Wn('scenes', form.name === 'journey' ? `${n} scenes; the formula works best with 6 to 9 (open, 4 to 7 places, close)` : `${n} scenes; the ${form.name} format works best with ${form.scenes[0]} to ${form.scenes[1]}`);
  if (total < 90 || total > 480) Wn('length', `about ${Math.round(total)} s; aim for 2 to 6 minutes`);
  const target = br && Number(br.duration);
  if (target > 0 && br.durationHard && total > target) Wn('length', `about ${Math.round(total)} s, over the brief's hard limit of ${Math.round(target)} s; cut words before cutting scenes`);
  else if (target > 0 && Math.abs(total - target) > target * .2) Wn('length', `about ${Math.round(total)} s, but the brief asks for ${Math.round(target)} s; ${total > target ? 'cut words or a scene' : 'add a beat or a scene'}, or agree a new length with the owner`);
  form.check(sb, Wn);
  return {errors, warnings};
}
