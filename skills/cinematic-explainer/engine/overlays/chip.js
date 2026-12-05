/* chip: a small outlined fact tag. tone "bad" is red, "good" is green, anything else uses the dim colour.
   {type: "chip", text, tone?, pos: [x, y] (its centre) or at: [x,y,z] / object id with dy?: 90} */
Film.overlay('chip', (L, o, x) => {
  const p0 = o.pos || x.project(o.at); if (!p0) return;
  const {LOOK, ease, sat} = x, a = ease.out(sat(x.t / .5)) * (1 - x.out); if (a <= .002) return;
  const col = o.tone === 'bad' ? '#ff5a52' : o.tone === 'good' ? '#3ddc84' : LOOK.dim, txt = String(o.text).toUpperCase();
  const w = L.measure(txt, 'mono', 18, .14) + 36, cx = p0[0], cy = p0[1] + (o.pos ? 0 : o.dy ?? 90), c = L.ctx;
  c.globalAlpha = a; L.panel(cx - w / 2, cy - 22, w, 44, .55); c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(cx - w / 2, cy - 22, w, 44); c.globalAlpha = 1;
  L.put(txt, cx, cy + 7, {kind: 'mono', size: 18, track: .14, color: col, align: 'center', t: x.t - .1, dur: .4, out: x.out, rise: 0});
});
