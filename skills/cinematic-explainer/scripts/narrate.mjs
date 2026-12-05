#!/usr/bin/env node
/* Speak every beat's narration with macOS `say`, save it as MP3 next to the storyboard,
   and write the real lengths back into the storyboard so beat timing follows the voice.

   node narrate.mjs path/to/storyboard.json [--voice Samantha] [--rate 165] [--force] [--list-voices]

   Writes audio/<scene>-<beat>.mp3 (m4a or wav without ffmpeg) and sets beat.audio, beat.narrationDur and beat.narrationHash.
   A beat whose narration has not changed since the last run is skipped (use --force to redo all).
   These files are what the MP4 uses, and what the artifact plays when Claude's own voice is not available. */
import {execFileSync} from 'node:child_process';
import {mkdirSync, writeFileSync, existsSync, rmSync, mkdtempSync} from 'node:fs';
import {join, relative} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {loadStoryboard} from './lib.mjs';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
if (args.includes('--list-voices')) { process.stdout.write(execFileSync('say', ['-v', '?'], {encoding: 'utf8'})); process.exit(0); }
const file = args.find(a => !a.startsWith('--') && a.endsWith('.json'));
if (!file) { console.error('usage: node narrate.mjs storyboard.json [--voice NAME] [--rate WPM] [--force] [--list-voices]'); process.exit(2); }
if (process.platform !== 'darwin') { console.error('narrate.mjs needs macOS (`say` and `afconvert`).'); process.exit(2); }

const {sb, abs, dir} = loadStoryboard(file);
const voice = opt('--voice') || (sb.voice && sb.voice.say) || 'Samantha';
const rate = +(opt('--rate') || (sb.voice && sb.voice.sayRate) || 165);   // words per minute (voice.rate is the TTS speed multiplier)
const force = args.includes('--force');

const voices = execFileSync('say', ['-v', '?'], {encoding: 'utf8'}).split('\n')
  .map(l => (l.match(/^(.*?)\s+[a-z]{2,3}_[A-Z0-9]{2,4}\s+#/) || [])[1]).filter(Boolean)
  .flatMap(n => [n.trim(), n.replace(/\s*\(.*\)\s*$/, '').trim()]);   // "Samantha (English (US))" also answers to "Samantha"
if (!voices.includes(voice)) { console.error(`voice "${voice}" is not installed. Run with --list-voices, or add it in System Settings > Accessibility > Spoken Content.`); process.exit(1); }

const outDir = join(dir, 'audio'); mkdirSync(outDir, {recursive: true});
const tmp = mkdtempSync(join(tmpdir(), 'narrate-'));
let made = 0, kept = 0, total = 0, wavWarned = false;
try {
  for (const sc of sb.scenes) sc.beats.forEach((b, j) => {
    if (!b.narration || !b.narration.trim()) { delete b.audio; delete b.narrationDur; delete b.narrationHash; return; }
    const hash = createHash('sha1').update(`${voice}|${rate}|${b.narration}`).digest('hex').slice(0, 12);
    const prev = b.audio && join(dir, b.audio);
    if (!force && b.narrationHash === hash && prev && existsSync(prev) && b.narrationDur) { kept++; total += b.narrationDur; return; }
    const txt = join(tmp, 'line.txt'), aiff = join(tmp, 'line.aiff');
    writeFileSync(txt, b.narration);
    execFileSync('say', ['-v', voice, '-r', String(rate), '-f', txt, '-o', aiff]);
    // MP3 first: artifacts shared outside the organization cannot carry M4A. Then AAC, then 16-bit WAV.
    let out = join(outDir, `${sc.id}-${j + 1}.mp3`);
    try { execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', aiff, '-codec:a', 'libmp3lame', '-q:a', '4', out], {stdio: 'pipe'}); }
    catch {
      if (!wavWarned) { console.warn('ffmpeg unavailable: writing m4a or wav. An artifact with m4a files cannot be shared outside your organization.'); wavWarned = true; }
      out = join(outDir, `${sc.id}-${j + 1}.m4a`);
      try { execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', aiff, out], {stdio: 'pipe'}); }
      catch { out = join(outDir, `${sc.id}-${j + 1}.wav`); execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16', aiff, out]); }
    }
    for (const ext of ['.mp3', '.m4a', '.wav']) { const other = join(outDir, `${sc.id}-${j + 1}${ext}`); if (other !== out && existsSync(other)) rmSync(other); }
    const info = execFileSync('afinfo', [out], {encoding: 'utf8'});
    const m = info.match(/estimated duration:\s*([\d.]+)/);
    if (!m) throw new Error(`could not read the length of ${out}`);
    if (+m[1] < .2) { console.error(`"say" produced no audio for ${sc.id} beat ${j + 1}. Speech synthesis is blocked here (a sandboxed shell does this); run narrate.mjs outside the sandbox.`); process.exit(1); }
    b.audio = relative(dir, out); b.narrationDur = Math.round(+m[1] * 100) / 100; b.narrationHash = hash;
    made++; total += b.narrationDur;
    console.log(`${sc.id} beat ${j + 1}: ${b.narrationDur.toFixed(2)} s`);
  });
} finally { rmSync(tmp, {recursive: true, force: true}); }

writeFileSync(abs, JSON.stringify(sb, null, 2) + '\n');
console.log(`${made} spoken, ${kept} unchanged, ${Math.round(total)} s of narration with ${voice} at ${rate} wpm -> ${outDir}`);
