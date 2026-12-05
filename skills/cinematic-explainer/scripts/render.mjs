#!/usr/bin/env node
/* Render a built film to MP4: every frame from headless Chromium, the synthesised soundtrack rendered offline,
   and each beat's narration file mixed in where the beat starts. Needs ffmpeg and Playwright.

   node render.mjs dist/ [--out film.mp4] [--fps 30] [--sub 4] [--w 1920 --h 1080] [--from 0] [--to end] [--crf 18] [--no-narration]

   Slow by design: a 4-minute film is about 7,200 frames x --sub renders each. Run it in the background.
   --sub 1 with --w 960 --h 540 makes a quick draft. */
import {spawn, execFileSync} from 'node:child_process';
import {writeFileSync, mkdtempSync, rmSync, existsSync, statSync} from 'node:fs';
import {join, resolve, dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {openFilm, dataUrlBuffer} from './headless.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const target = args.find((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--'))) || 'dist';
const FPS = +opt('--fps', 30), SUB = +opt('--sub', 4), W = +opt('--w', 1920), H = +opt('--h', 1080), CRF = opt('--crf', '18');
const base = existsSync(target) && statSync(target).isDirectory() ? resolve(target) : dirname(resolve(target));
const OUT = resolve(opt('--out', join(base, 'film.mp4')));
try { execFileSync('ffmpeg', ['-version'], {stdio: 'ignore'}); } catch { console.error('ffmpeg is not installed (brew install ffmpeg).'); process.exit(2); }

const {browser, page, info, log} = await openFilm(target, {w: W, h: H});
if (!info.ready) { console.error(`film did not start: ${info.error}`); await browser.close(); process.exit(1); }
const FROM = +opt('--from', 0), TO = Math.min(+opt('--to', info.duration), info.duration), LEN = TO - FROM;
const tmp = mkdtempSync(join(tmpdir(), 'film-'));
const t0 = Date.now(), fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

try {
  // 1. Soundtrack (room tones + cues), rendered offline by the page's own audio graph, pulled out in chunks.
  const bytes = await page.evaluate(() => __film.soundtrack());
  const chunks = []; for (let i = 0; i * (4 << 20) < bytes; i++) chunks.push(Buffer.from(await page.evaluate(i => __film.soundtrackChunk(i), i), 'base64'));
  const wav = join(tmp, 'soundtrack.wav'); writeFileSync(wav, Buffer.concat(chunks));

  // 2. Audio graph for ffmpeg: soundtrack trimmed to the range, plus each narration file delayed to its beat.
  const inputs = ['-i', wav], parts = [`[1:a]atrim=start=${FROM}:duration=${LEN},asetpts=PTS-STARTPTS[s0]`], labels = ['[s0]'];
  if (!args.includes('--no-narration')) {
    for (const b of info.beats) {
      if (!b.audio || b.start + b.dur <= FROM || b.start >= TO) continue;
      const src = resolve(base, b.audio); if (!existsSync(src)) { console.warn(`missing narration ${b.audio}; skipped`); continue; }
      inputs.push('-i', src); const k = inputs.length / 2, lag = b.start - FROM;
      parts.push(lag >= 0 ? `[${k}:a]aresample=48000,adelay=${Math.round(lag * 1000)}:all=1[n${k}]` : `[${k}:a]aresample=48000,atrim=start=${-lag},asetpts=PTS-STARTPTS[n${k}]`);
      labels.push(`[n${k}]`);
    }
  }
  parts.push(`${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.95,atrim=duration=${LEN}[aout]`);

  // 3. Frames: JPEG from the page into ffmpeg's stdin, encoded once with the mixed audio.
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', ...inputs,
    '-filter_complex', parts.join(';'), '-map', '0:v', '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', CRF, '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', LEN.toFixed(3), OUT], {stdio: ['pipe', 'inherit', 'inherit']});
  const done = new Promise((ok, no) => ff.on('close', c => c === 0 ? ok() : no(new Error(`ffmpeg exited with ${c}`))));
  const N = Math.round(LEN * FPS);
  for (let f = 0; f < N; f++) {
    const T = FROM + f / FPS;
    const url = await page.evaluate(([T, n]) => { __film.renderAt(T, n); return __film.frame('image/jpeg', .95); }, [T, SUB]);
    if (!ff.stdin.write(dataUrlBuffer(url))) await new Promise(r => ff.stdin.once('drain', r));
    if (f % (FPS * 5) === 0 || f === N - 1) {
      const el = (Date.now() - t0) / 1000, eta = f ? el / (f + 1) * (N - f - 1) : 0;
      console.log(`frame ${f + 1}/${N}  film ${fmt(T - FROM)} of ${fmt(LEN)}  elapsed ${fmt(el)}  left ~${fmt(eta)}`);
    }
  }
  ff.stdin.end(); await done;
  const errs = log.filter(l => !/^warning/.test(l)); if (errs.length) console.warn(errs.join('\n'));
  console.log(`wrote ${OUT} (${fmt(LEN)} at ${W}x${H}, ${FPS} fps) in ${fmt((Date.now() - t0) / 1000)}`);
} finally { await browser.close(); rmSync(tmp, {recursive: true, force: true}); }
