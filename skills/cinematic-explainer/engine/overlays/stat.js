/* stat: one big number in the accent colour that counts up, with what it measures and whose figure it is.
   {type: "stat", value: 3 or "about 3×", from?: 1, prefix?, suffix?, decimals?, label, source, pos?: [1500, 420], count?: 1.6} */
Film.overlay('stat', (L, o, x) => {
  const {LOOK, ease, sat} = x, pos = o.pos || [1500, 420], d = o.decimals || 0;
  let v = o.value;
  if (typeof v === 'number') {
    const k = ease.io(sat((x.t - .3) / (o.count || 1.6))), n = (o.from ?? 0) + (v - (o.from ?? 0)) * k;
    v = n.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
  }
  L.put((o.prefix || '') + v + (o.suffix || ''), pos[0], pos[1], {kind: 'mono', size: o.size || 150, color: LOOK.accent, align: 'center', t: x.t, dur: .5, out: x.out, rise: 0});
  if (o.label) L.put(String(o.label).toUpperCase(), pos[0], pos[1] + 64, {kind: 'mono', size: 21, track: .18, color: LOOK.text, align: 'center', t: x.t - .5, out: x.out, rise: 0});
  if (o.source) L.put(String(o.source).toUpperCase(), pos[0], pos[1] + 100, {kind: 'mono', size: 17, track: .16, color: LOOK.dim, align: 'center', t: x.t - .8, out: x.out, rise: 0});
});
