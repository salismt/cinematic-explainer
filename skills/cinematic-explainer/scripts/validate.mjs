#!/usr/bin/env node
// Usage: node validate.mjs path/to/storyboard.json
// Checks the storyboard contract and the voice rules. Exit code 1 when there are errors.
import {loadStoryboard, validate, totalSeconds} from './lib.mjs';

const path = process.argv[2];
if (!path) { console.error('usage: node validate.mjs storyboard.json'); process.exit(2); }
let loaded;
try { loaded = loadStoryboard(path); } catch (e) { console.error(`ERROR storyboard: ${e.message}`); process.exit(1); }
const {sb, dir} = loaded;
const {errors, warnings} = validate(sb, dir);
for (const e of errors) console.log(`ERROR ${e}`);
for (const w of warnings) console.log(`WARN  ${w}`);
const beats = (sb.scenes || []).reduce((a, s) => a + ((s.beats || []).length), 0);
console.log(`${errors.length} error(s), ${warnings.length} warning(s). ${(sb.scenes || []).length} scenes, ${beats} beats, about ${(() => { try { return Math.round(totalSeconds(sb)); } catch { return '?'; } })()} s.`);
process.exit(errors.length ? 1 : 0);
