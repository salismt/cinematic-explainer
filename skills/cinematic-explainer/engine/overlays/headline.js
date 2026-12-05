/* headline: one bold line at the top centre; words between *stars* are drawn in the accent colour. Use it for the hook question.
   {type: "headline", text: "Where does the *extra heat* come from?", y?: 150, size?: 60} */
Film.overlay('headline', (L, o, x) => {
  const {LOOK, ease, sat} = x, a = ease.out(sat(x.t / .8)) * (1 - x.out); if (a <= .002) return;
  const size = o.size || 60, y = o.y || 150, parts = String(o.text).split('*'), c = L.ctx;
  L.font('medium', size); const total = parts.reduce((w, p) => w + c.measureText(p).width, 0);
  let cx = 960 - total / 2; c.globalAlpha = a; c.textAlign = 'left';
  parts.forEach((p, i) => { c.fillStyle = i % 2 ? LOOK.accent : LOOK.text; c.fillText(p, cx, y + (1 - a) * 12); cx += c.measureText(p).width; });
  c.globalAlpha = 1;
});
