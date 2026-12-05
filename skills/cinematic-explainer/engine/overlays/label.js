/* label: a short dim line centred under an object, for naming things side by side.
   {type: "label", at: [x,y,z] or an object id, or pos: [x, y] on the 1920x1080 stage; text, dy?: 60} */
Film.overlay('label', (L, o, x) => {
  const p = o.pos || x.project(o.at); if (!p) return;
  L.put(String(o.text).toUpperCase(), p[0], p[1] + (o.pos ? 0 : o.dy ?? 60), {kind: 'mono', size: 18, track: .18, color: o.accent ? x.LOOK.accentText : x.LOOK.dim, align: 'center', t: x.t - .2, dur: .6, out: x.out, rise: 0});
});
