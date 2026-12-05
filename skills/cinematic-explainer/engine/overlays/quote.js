/* quote: a dark card with one short quoted line and who said it, when.
   {type: "quote", text, by, pos?: [1220, 640] (top-left corner), width?: 600} */
Film.overlay('quote', (L, o, x) => {
  const {LOOK, ease, sat} = x, a = ease.out(sat(x.t / .6)) * (1 - x.out); if (a <= .002) return;
  const [px, py] = o.pos || [1220, 640], w = o.width || 600, lines = L.wrap(o.text, 'sans', 34, w - 60), h = 110 + lines.length * 46, c = L.ctx;
  c.globalAlpha = a; L.panel(px, py, w, h, .82); c.strokeStyle = LOOK.line; c.lineWidth = 2; c.strokeRect(px, py, w, h);
  c.font = `italic 400 64px ${'"STIX Two Text", serif'}`; c.fillStyle = LOOK.accent; c.fillText('“', px + 28, py + 62); c.globalAlpha = 1;
  lines.forEach((l, k) => L.put(l, px + 30, py + 92 + k * 46, {kind: 'sans', size: 34, color: LOOK.text, t: x.t - .2 - k * .15, dur: .6, out: x.out, rise: 0}));
  if (o.by) L.put(String(o.by).toUpperCase(), px + 30, py + h - 24, {kind: 'mono', size: 16, track: .16, color: LOOK.dim, t: x.t - .6, out: x.out, rise: 0});
});
