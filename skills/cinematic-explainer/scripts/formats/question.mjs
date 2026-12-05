// The question format (references/story-question.md): a hook question, mechanisms each with a picture, a number and a price, the answer, back to the first image.
export default {
  name: 'question',
  needsUnit: false,
  maxBeats: 6,
  scenes: [4, 12],
  check(sb, warn) {
    const first = sb.scenes[0], last = sb.scenes[sb.scenes.length - 1];
    if (!first.beats.some(b => /\?/.test(JSON.stringify([b.caption, b.narration, b.overlays])))) warn(`scene ${first.id}`, 'the opening scene asks no question (the hook)');
    if (sb.scenes.length > 1 && last.archetype !== first.archetype) warn(`scene ${last.id}`, `the closing scene does not return to the opening image (archetype ${last.archetype}, opened with ${first.archetype})`);
  },
};
