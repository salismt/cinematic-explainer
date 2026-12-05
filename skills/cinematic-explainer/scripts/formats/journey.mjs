// The journey format (references/story.md): a unit, places in causal order, a running counter, the turn to "you", back to the unit.
export default {
  name: 'journey',
  needsUnit: true,
  maxBeats: 3,
  scenes: [5, 10],
  check(sb, warn) {
    const n = sb.scenes.length;
    if (n >= 4) { const turn = sb.scenes[n - 2]; if (!turn.beats.some(b => /\byou(r)?\b/i.test((b.caption || '') + ' ' + (b.narration || '')))) warn(`scene ${turn.id}`, 'second-to-last scene does not turn to "you"'); }
  },
};
