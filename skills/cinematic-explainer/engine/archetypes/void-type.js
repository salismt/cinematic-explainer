/* void-type: a black frame for big statements. Use it to open and close the film.
   Each beat's caption is set large and centred; beat.sub adds a smaller dim line; the counter can sit beneath. */
Film.archetype('void-type', {
  kind: '2d', hud: false, captions: false,
  defaults: {size: 62, y: 470, showCounter: true, glow: .6, glowColor: null},
  grade: {bloom: 0, vignette: 0, grain: .02, ca: 0},
  glsl: `uniform float uGlow; uniform vec3 uGlowCol;
void main(){ vec2 q = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float h = fbm(q * 1.4 + vec2(uTime * .015, -uTime * .01));
  vec3 c = vec3(.003, .0035, .005) + uGlowCol * uGlow * .03 * h * smoothstep(1.1, 0., length(q - vec2(0., -.08)));
  o = vec4(c, 1e4); }`,
  uniforms(P) { const K = Film.kit; return {uGlow: P.glow, uGlowCol: K.lin(K.hexRGB(P.glowColor || '#ffb347'))}; },
  draw(L, P, s, X) {
    const {LOOK, sat} = X;
    for (let j = 0; j < s.n; j++) {
      const bt = s.bt(j); if (bt < 0) continue;
      const b = s.sc.beats[j], nb = s.bt(j + 1), out = nb > -1e8 ? sat(nb / .6) : 0; if (out >= 1) continue;
      const size = b.size || P.size, lines = L.wrap(b.caption || '', 'light', size, 1560), lh = size * 1.22;
      const y0 = P.y - (lines.length - 1) * lh / 2;
      lines.forEach((l, k) => L.put(l, 960, y0 + k * lh, {kind: 'light', size, color: LOOK.text, align: 'center', t: bt - .5 - k * .4, by: 'word', stagger: .11, dur: 1.2, out, rise: 0}));
      const below = y0 + (lines.length - 1) * lh;
      if (b.sub) L.put(b.sub, 960, below + 110, {kind: 'sans', size: 30, color: LOOK.dim, align: 'center', t: bt - 1.6, by: 'word', stagger: .06, dur: 1, out, rise: 0});
      if (P.showCounter && j === s.n - 1) { const c = X.counterAt(s.T); if (c) L.put(c, 960, below + (b.sub ? 190 : 120), {kind: 'mono', size: 28, color: LOOK.dim, align: 'center', t: bt - 2.4, out}); }
    }
  },
});
