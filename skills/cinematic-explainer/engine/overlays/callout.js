/* callout: a label pinned to a point in the scene by an elbow leader line.
   {type: "callout", at: [x,y,z] or an object id (diorama), text, side?: "left"|"right", lift?: 90, reach?: 150, delay?, keep?} */
Film.overlay('callout', (L, o, x) => {
  const p = x.project(o.at); if (!p) return;
  const {LOOK, ease, sat} = x, a = ease.out(sat(x.t / .6)) * (1 - x.out); if (a <= .002) return;
  const side = o.side || (p[0] > 960 ? 'right' : 'left'), dir = side === 'left' ? -1 : 1, lift = o.lift ?? 90, reach = o.reach ?? 150;
  const grow = ease.io(sat(x.t / .5)), c = L.ctx, ex = p[0] + dir * reach, ey = p[1] - lift;
  c.globalAlpha = a; c.strokeStyle = LOOK.text; c.fillStyle = LOOK.text; c.lineWidth = 1.5;
  c.beginPath(); c.arc(p[0], p[1], 4, 0, 7); c.fill();
  c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], p[1] - lift * Math.min(1, grow * 2));
  if (grow > .5) c.lineTo(p[0] + dir * reach * (grow - .5) * 2, ey); c.stroke(); c.globalAlpha = 1;
  L.put(String(o.text).toUpperCase(), ex + dir * 12, ey + 7, {kind: 'mono', size: 19, track: .16, color: LOOK.text, align: side === 'left' ? 'right' : 'left', t: x.t - .35, dur: .5, out: x.out, rise: 0});
});
