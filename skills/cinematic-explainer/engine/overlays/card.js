/* card: a titled list on a dark card; `add` appears last, in the accent colour, prefixed with +.
   {type: "card", title, items: ["the compressor", "the fans"], add?: "not the heat", pos?: [1180, 560] (top-left corner)} */
Film.overlay('card', (L, o, x) => {
  const {LOOK, ease, sat} = x, a = ease.out(sat(x.t / .6)) * (1 - x.out); if (a <= .002) return;
  const [px, py] = o.pos || [1180, 560], body = (o.items || []).join('  ·  '), w = Math.max(L.measure(body, 'medium', 32), L.measure(String(o.title || '').toUpperCase(), 'mono', 18, .2)) + 70;
  const h = o.add ? 170 : 124, c = L.ctx;
  c.globalAlpha = a; L.panel(px, py, w, h, .82); c.strokeStyle = LOOK.line; c.lineWidth = 2; c.strokeRect(px, py, w, h); c.globalAlpha = 1;
  if (o.title) L.put(String(o.title).toUpperCase(), px + 35, py + 46, {kind: 'mono', size: 18, track: .2, color: LOOK.dim, t: x.t - .1, out: x.out, rise: 0});
  L.put(body, px + 35, py + 94, {kind: 'medium', size: 32, color: LOOK.text, t: x.t - .3, by: 'word', stagger: .12, out: x.out, rise: 0});
  if (o.add) L.put('+ ' + o.add, px + 35, py + 142, {kind: 'medium', size: 32, color: LOOK.accentText, t: x.t - 1.4, dur: .6, out: x.out});
});
