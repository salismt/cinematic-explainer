/* chart2d: the lite scene for content with no physical place. Drawn crisp on the text layer over a dark lit field.
   type line:     data {labels: [], series: [{name, values: [], color?}]}, unit, highlight (label index) on the last beat,
                  marker {from, to, dur?, label?}: a dot that slides along the first series (0..1 of its length) on the last beat
   type bar:      data {labels: [], values: []}, unit, highlight (bar index)
   type timeline: events [{at, label}], revealed across the beats; highlight (event index) in the accent
   type compare:  items [{label, value, unit?}] two or three big numbers; ratio (text) on the last beat
   Numbers drawn here count as numbers in the film: cite them in the beat's sources. */
Film.archetype('chart2d', {
  kind: '2d', scrim: 0, hud: true, captions: true,
  defaults: {type: 'line', unit: '', highlight: -1, data: {labels: [], series: []}, events: [], items: [], ratio: '', grid: true, glow: '#5fb4ff'},
  glsl: `uniform vec3 uGlow;
void main(){ vec2 q = (gl_FragCoord.xy - .5 * uRes) / uRes.y; vec3 c = vec3(.004, .005, .008);
  c += uGlow * .025 * exp(-dot(q - vec2(.1, .05), q - vec2(.1, .05)) * 3.);
  vec2 g = abs(fract(gl_FragCoord.xy / uRes.y * 18.) - .5); c += vec3(.006) * smoothstep(.49, .5, max(g.x, g.y));
  c *= 1. - .2 * fbm(q * 2. + uTime * .02); o = vec4(c, 1e4); }`,
  uniforms(P) { return {uGlow: Film.kit.lin(Film.kit.hexRGB(P.glow))}; },
  draw(L, P, s, X) {
    const {LOOK, sat, ease} = X, c = L.ctx, x0 = 200, x1 = 1720, y0 = 250, y1 = 760, last = s.n - 1;
    const t0 = s.bt(0), grow = ease.io(sat((t0 - .6) / Math.max(1.5, (s.sc._beats[0] ? s.sc._beats[0].dur : 6) * .6)));
    const hiOn = ease.out(sat((s.bt(last) - .4) / 1)) * (s.n > 1 ? 1 : 0);
    const fmt = v => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+(+v).toFixed(2))) + (P.unit ? ' ' + P.unit : '');
    const axisA = ease.out(sat(t0 / .8));
    c.globalAlpha = axisA; c.strokeStyle = LOOK.line; c.lineWidth = 2;
    if (P.type === 'line' || P.type === 'bar') { c.beginPath(); c.moveTo(x0, y1); c.lineTo(x1, y1); c.stroke(); }
    c.globalAlpha = 1;
    if (P.type === 'line') {
      const S = (P.data.series || []), labels = P.data.labels || [], all = S.flatMap(x => x.values), lo = Math.min(0, ...all), hi = Math.max(...all) * 1.08 || 1;
      const X_ = i => x0 + (x1 - x0) * i / Math.max(1, labels.length - 1), Y_ = v => y1 - (y1 - y0) * (v - lo) / (hi - lo);
      labels.forEach((l, i) => { if (labels.length <= 12 || i % Math.ceil(labels.length / 10) === 0) L.put(String(l), X_(i), y1 + 40, {kind: 'mono', size: 18, color: LOOK.dim, align: 'center', t: t0 - .3}); });
      S.forEach((ser, k) => { const col = ser.color || (k ? LOOK.dim : LOOK.text); c.strokeStyle = col; c.lineWidth = k ? 2.5 : 4; c.lineJoin = 'round'; c.beginPath();
        const n = ser.values.length, upto = grow * (n - 1);
        for (let i = 0; i <= Math.floor(upto); i++) c.lineTo(X_(i), Y_(ser.values[i]));
        const f = upto - Math.floor(upto), i0 = Math.floor(upto); if (i0 < n - 1) c.lineTo(X_(i0 + f), Y_(ser.values[i0] + (ser.values[i0 + 1] - ser.values[i0]) * f)); c.stroke();
        if (ser.name) L.put(ser.name, X_(Math.min(n - 1, upto)) + 14, Y_(ser.values[Math.min(n - 1, Math.round(upto))]) + 6, {kind: 'mono', size: 18, color: col, t: t0 - 1}); });
      const h = P.highlight; if (h >= 0 && hiOn > 0 && S[0]) { const v = S[0].values[h]; c.globalAlpha = hiOn; c.fillStyle = LOOK.accent; c.beginPath(); c.arc(X_(h), Y_(v), 11, 0, 7); c.fill();
        c.strokeStyle = LOOK.accent; c.setLineDash([6, 8]); c.beginPath(); c.moveTo(X_(h), Y_(v)); c.lineTo(X_(h), y1); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
        L.put(fmt(v), X_(h), Y_(v) - 30, {kind: 'mono', size: 30, color: LOOK.accentText, align: 'center', t: s.bt(last) - .6}); }
      const mk = P.marker, ms = mk && S[0] && S[0].values;   // a dot that slides along the first series on the last beat, with drop lines to both axes
      if (ms && ms.length > 1 && hiOn > 0) { const n = ms.length, f = sat(X.mix(mk.from ?? 0, mk.to ?? 1, ease.io(sat((s.bt(last) - .5) / (mk.dur || 3))))) * (n - 1), i0 = Math.min(n - 2, Math.floor(f));
        const mx = X_(f), my = Y_(ms[i0] + (ms[i0 + 1] - ms[i0]) * (f - i0));
        c.globalAlpha = hiOn; c.strokeStyle = LOOK.dim; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, my); c.lineTo(mx, my); c.lineTo(mx, y1); c.stroke();
        c.fillStyle = LOOK.accent; c.globalAlpha = .25 * hiOn; c.beginPath(); c.arc(mx, my, 26, 0, 7); c.fill();
        c.globalAlpha = hiOn; c.fillStyle = LOOK.text; c.beginPath(); c.arc(mx, my, 10, 0, 7); c.fill(); c.globalAlpha = 1;
        if (mk.label) L.put(mk.label, mx + 24, my - 24, {kind: 'mono', size: 20, color: LOOK.accentText, t: s.bt(last) - .8}); }
    } else if (P.type === 'bar') {
      const vals = P.data.values || [], labels = P.data.labels || [], hi = Math.max(...vals) * 1.1 || 1, n = vals.length, bw = (x1 - x0) / n;
      vals.forEach((v, i) => { const g = ease.out(sat(grow * n * 1.3 - i * .3)), h = (y1 - y0) * v / hi * g, isH = i === P.highlight && hiOn > 0;
        c.fillStyle = isH ? LOOK.accent : 'rgba(238,241,246,.82)'; c.globalAlpha = isH ? .6 + .4 * hiOn : 1; c.fillRect(x0 + i * bw + bw * .18, y1 - h, bw * .64, h); c.globalAlpha = 1;
        if (g > .9) L.put(fmt(v), x0 + i * bw + bw / 2, y1 - h - 16, {kind: 'mono', size: 20, color: isH ? LOOK.accentText : LOOK.dim, align: 'center', t: t0 - 1.5});
        L.put(String(labels[i] ?? ''), x0 + i * bw + bw / 2, y1 + 40, {kind: 'mono', size: 18, color: LOOK.dim, align: 'center', t: t0 - .3}); });
    } else if (P.type === 'timeline') {
      const ev = P.events || [], ats = ev.map(e => +e.at), lo = Math.min(...ats), hi = Math.max(...ats), X_ = v => x0 + (x1 - x0) * (v - lo) / Math.max(1e-9, hi - lo), ym = 520;
      c.globalAlpha = axisA; c.strokeStyle = LOOK.line; c.lineWidth = 2; c.beginPath(); c.moveTo(x0 - 40, ym); c.lineTo(x1 + 40, ym); c.stroke(); c.globalAlpha = 1;
      const span = s.sc._beats.reduce((a, b) => a + b.dur, 0), tt = s.T - s.sc._beats[0].start;
      ev.forEach((e, i) => { const at = (i / Math.max(1, ev.length)) * span * .8 + .6, a = ease.out(sat((tt - at) / .8)); if (a <= 0) return;
        const isH = i === P.highlight && hiOn > 0, x = X_(+e.at), up = i % 2 === 0;
        c.globalAlpha = a; c.fillStyle = isH ? LOOK.accent : LOOK.text; c.beginPath(); c.arc(x, ym, isH ? 10 : 7, 0, 7); c.fill();
        c.strokeStyle = isH ? LOOK.accent : LOOK.line; c.beginPath(); c.moveTo(x, ym); c.lineTo(x, up ? ym - 70 : ym + 70); c.stroke(); c.globalAlpha = 1;
        L.put(String(e.at), x, up ? ym - 120 : ym + 110, {kind: 'mono', size: 22, color: isH ? LOOK.accentText : LOOK.dim, align: 'center', t: tt - at});
        L.put(e.label, x, up ? ym - 86 : ym + 144, {kind: 'sans', size: 24, color: LOOK.text, align: 'center', t: tt - at - .2}); });
    } else if (P.type === 'compare') {
      const it = P.items || [], n = it.length || 1, w = (x1 - x0) / n;
      it.forEach((e, i) => { const cx = x0 + w * (i + .5), a = s.bt(0) - .6 - i * .8;
        L.put(String(e.label), cx, 360, {kind: 'mono', size: 20, track: .14, color: LOOK.dim, align: 'center', t: a});
        L.put(String(e.value) + (e.unit ? ' ' + e.unit : ''), cx, 500, {kind: 'light', size: 110, color: i === P.highlight && hiOn > 0 ? LOOK.accentText : LOOK.text, align: 'center', t: a - .3}); });
      if (P.ratio && hiOn > 0) L.put(P.ratio, 960, 640, {kind: 'sans', size: 40, color: LOOK.accentText, align: 'center', t: s.bt(last) - .5, by: 'word'});
    }
  },
});
