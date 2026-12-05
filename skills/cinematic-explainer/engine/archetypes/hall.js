/* hall: an aisle between two rows of repeating units under ceiling lights.
   Servers, archive shelves, hospital beds, lockers, warehouse racks: anything that repeats.
   The hero unit (heroZ, heroSide) can glow in the accent colour on beat 2. Units: metres. */
Film.archetype('hall', {
  kind: '3d', far: 90, defaultCamera: 'dolly',
  defaults: {
    spacing: .62, height: 2.1, depth: 1.1, aisle: 1.6, length: 60, ceiling: 3.3, lightSpacing: 3.1,
    light: '#ffe4c2', lightIntensity: 2.2, body: '#202328', pattern: 'leds', density: .7, blink: 1,
    led1: '#29ff6a', led2: '#3f7dff', haze: .6, floor: 'tiles', reflect: .5,
    heroZ: 14, heroSide: 1, heroGlow: true, accent: null,
  },
  glsl: `
uniform vec4 uUnit;   // spacing, height, depth, aisle
uniform vec4 uLight;  // rgb, intensity
uniform vec4 uHall;   // length, ceiling, light spacing, haze
uniform vec4 uEmis;   // pattern, density, blink, reflect
uniform vec3 uLed1, uLed2, uBody, uAccent;
uniform vec4 uHero;   // z, side, glow 0..1, floor type
float cx(){ return uUnit.w * .5 + uUnit.z * .5; }
vec2 map(vec3 p){
  vec2 r = vec2(p.y, 1.);
  float ax = abs(p.x), sp = uUnit.x, zc = (fract(p.z / sp + .5) - .5) * sp;
  float rows = max(-p.z, p.z - uHall.x);
  float rack = sdBox(vec3(ax - cx(), p.y - uUnit.y * .5, zc), vec3(uUnit.z * .5, uUnit.y * .5, sp * .47)) - .004;
  r = opU(r, vec2(max(rack, rows), 2.));
  r = opU(r, vec2(uHall.y - p.y, 3.));
  float zl = (fract(p.z / uHall.z + .5) - .5) * uHall.z;
  r = opU(r, vec2(sdBox(vec3(p.x, p.y - uHall.y + .05, zl), vec3(uUnit.w * .45, .025, .07)), 4.));
  r = opU(r, vec2(max(sdBox2(vec2(ax - cx(), p.y - uUnit.y - .42), vec2(uUnit.z * .42, .025)), rows), 5.));
  r = opU(r, vec2(min(uHall.x + 5. - p.z, p.z + 14.), 6.));
  r = opU(r, vec2(cx() + uUnit.z * .5 + 1.4 - ax, 6.));
  return r; }
float heroMask(vec3 p){ float idx = floor(p.z / uUnit.x + .5), hz = floor(uHero.x / uUnit.x + .5);
  return step(abs(idx - hz), .5) * step(0., p.x * uHero.y); }
void unitFront(vec3 p, float t, out vec3 alb, out vec3 em, out float rough){
  float sp = uUnit.x, zc = (fract(p.z / sp + .5) - .5) * sp, rid = floor(p.z / sp + .5) + (p.x > 0. ? 311. : 0.);
  float u = zc, v = p.y, px = t * gPx, kk = .004 / (.004 + px);
  alb = uBody * .25; em = vec3(0.); rough = .55;
  if (abs(u) > sp * .43 || v < .06 || v > uUnit.y - .06){ alb = uBody; rough = .4; return; }
  float pat = uEmis.x;
  if (pat < .5){ /* leds: 1U slots with status and activity lights */
    float slot = floor((v - .06) / .045), fv = fract((v - .06) / .045), hr = hash11(slot * 7.1 + rid * 13.7);
    float gap = smoothstep(0., .1, fv) * smoothstep(1., .9, fv);
    if (hr < uEmis.y){
      alb = uBody * .45 * (.6 + .4 * gap);
      float y = (fv - .5) * .045;
      em += uLed1 * smoothstep(.0036 + px, .0008, length(vec2(u + sp * .39, y))) * 1.8 * kk * kk;
      float act = step(.45, hash11(slot + rid * 3. + floor(uTime * (2. + 9. * hr) * uEmis.z)));
      em += uLed2 * smoothstep(.0032 + px, .0008, length(vec2(u + sp * .36, y))) * act * 2.4 * kk * kk;
      if (hr < uEmis.y * .35 && u > 0.){ float c = floor(u / .02), cu = fract(u / .02);
        float on = step(.55, hash11(c * 5. + slot * 3. + rid + floor(uTime * 11. * uEmis.z * hash11(c + slot))));
        em += uLed1 * smoothstep(.34, .1, abs(cu - .5)) * smoothstep(.16, .04, abs(fv - .25)) * on * 1.6 * kk; }
    }
    vec2 hq = vec2(u, v) / .0045; hq.x += .5 * floor(hq.y); float hole = smoothstep(.36, .26, length(fract(hq) - .5));
    alb = mix(alb * .7 + .02, alb * (1. - .6 * hole), smoothstep(.003, .0008, px));
  } else if (pat < 1.5){ /* bars: slow glowing bars, a travelling wave */
    float nv = (v - .1) / .19, slot = floor(nv), fv = fract(nv), hr = hash11(slot * 5.1 + rid * 9.7);
    alb = uBody * .3 * (.4 + .6 * smoothstep(0., .04, fv) * smoothstep(1., .96, fv));
    float bar = smoothstep(.05, .03, abs(fv - .85)) * step(abs(u), sp * .4) * step(hr, uEmis.y + .2);
    float act = .5 + .5 * sin(uTime * (1. + 2. * hr) * uEmis.z + hr * 40.), wave = exp(-pow((p.z - mod(uTime * 6. * uEmis.z, uHall.x + 20.) + 10.) * .45, 2.));
    em += uLed1 * bar * (.4 + 1.2 * act + 3. * wave);
  } else if (pat < 2.5){ /* cells: a grid of softly lit compartments (shelves, lockers, beds) */
    vec2 g = vec2(u / (sp * .86) + .5, (v - .06) / ((uUnit.y - .12) / 4.)); vec2 gi = floor(vec2(g.x * 2., g.y)), gf = fract(vec2(g.x * 2., g.y));
    float on = step(hash21(gi + rid), uEmis.y), frame = smoothstep(.06, .03, min(min(gf.x, 1. - gf.x), min(gf.y, 1. - gf.y)));
    alb = mix(uBody * .5, uBody, frame); em += uLed1 * on * (1. - frame) * .45 * (.7 + .3 * sin(uTime * uEmis.z + rid));
  }
  if (uHero.z > .001 && heroMask(p) > .5){
    float edge = smoothstep(.03, .0, min(abs(abs(u) - sp * .43), min(abs(v - .06), abs(v - uUnit.y + .06))));
    em += uAccent * (edge * 6. + .25) * uHero.z; }
}
vec3 lightAt(vec3 p, vec3 n){ vec3 E = vec3(0.); float z0 = floor(p.z / uHall.z + .5) * uHall.z;
  for (int k = -1; k <= 1; k++){ vec3 lp = vec3(clamp(p.x, -uUnit.w * .45, uUnit.w * .45), uHall.y - .08, z0 + float(k) * uHall.z);
    vec3 L = lp - p; float d2 = dot(L, L); L *= inversesqrt(d2); E += (max(dot(n, L), 0.) * .85 + .15) * max(L.y, 0.) / (d2 + .3); }
  return uLight.rgb * uLight.a * E; }
vec3 shadeHall(vec3 p, vec3 n, vec3 rd, float id, float t, out float refl){
  vec3 alb = vec3(.05), em = vec3(0.); float rough = .6, px = t * gPx; refl = 0.;
  if (id < 1.5){ vec2 tl = p.xz / .6, f = fract(tl) - .5, ti = floor(tl); float m = max(abs(f.x), abs(f.y));
    float seam = smoothstep(.486, .498, m) * smoothstep(.03, .005, px);
    if (uHero.w < .5){ alb = vec3(.14, .145, .15) * (.85 + .3 * hash21(ti)); float perf = step(abs(ti.x + .5), 1.1) * step(.45, hash21(ti + 3.));
      vec2 hq = fract(p.xz / .03) - .5; alb *= 1. - .7 * perf * step(m, .43) * mix(.4, smoothstep(.34, .26, length(hq)), smoothstep(.02, .006, px));
      refl = mix(.5, .1, perf) * (1. - seam); }
    else { alb = vec3(.11, .11, .115) * (.8 + .4 * fbm(p.xz * .7)); refl = .35; }
    alb *= 1. - .6 * seam; rough = .3; }
  else if (id < 2.5){ if (abs(n.x) > .7 && n.x * p.x < 0. && abs(p.x) < cx()) unitFront(p, t, alb, em, rough); else alb = uBody * .6; }
  else if (id < 3.5) alb = vec3(.06, .062, .07);
  else if (id < 4.5){ em = uLight.rgb * (min(uLight.a, 3.) * 4. + .2); alb = vec3(0.); }
  else if (id < 5.5){ alb = vec3(.12); rough = .4; }
  else alb = vec3(.035, .037, .042);
  float a = ambOcc(p, n, .06);
  vec3 col = alb * (lightAt(p, n) + vec3(.01, .011, .014) * (.6 + .4 * n.y) + uLed1 * .02 * uEmis.y) * a + em;
  vec3 lp = vec3(clamp(p.x, -.6, .6), uHall.y - .08, floor(p.z / uHall.z + .5) * uHall.z);
  col += lightUp(vec3(.5), rough, 0., n, -rd, normalize(lp - p), uLight.rgb * uLight.a) * a * .25 / (dot(lp - p, lp - p) * .3 + 1.);
  return col; }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  float rf; vec3 col = shadeHall(p, n, rd, id, t, rf);
  if (rf * uEmis.w > .01){ vec3 r = normalize(reflect(rd, n) + jitter3() * .04); float id2; vec3 o2 = p + n * .01; float t2 = marchFast(o2, r, 40., id2);
    if (id2 > 0.){ vec3 p2 = o2 + r * t2; float q; col += shadeHall(p2, calcNormal(p2, .002 * t2 + .001), r, id2, t + t2, q) * exp(-t2 * .04) * rf * uEmis.w * (.25 + .75 * pow(1. - max(dot(-rd, n), 0.), 4.)); } }
  /* haze: light scattered from the ceiling bars along the view ray */
  float tt = min(t, 70.), j = ign(gl_FragCoord.xy + uFrame * 5.588), sc = 0.;
  for (int i = 0; i < 8; i++){ vec3 ps = uRo + rd * tt * (float(i) + j) / 8.; vec3 L = vec3(clamp(ps.x, -.6, .6), uHall.y - .08, floor(ps.z / uHall.z + .5) * uHall.z) - ps; sc += 1. / (dot(L, L) + .5); }
  return col + uLight.rgb * min(uLight.a, 3.) * sc / 8. * tt * .006 * uHall.w; }
vec3 sky(vec3 rd){ return vec3(0.); }
`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h));
    const pat = {leds: 0, bars: 1, cells: 2, none: 3}[P.pattern] ?? 0;
    const glow = P.heroGlow ? K.ease.io(K.sat(s.bt(1) / 2.5)) : 0;
    return {uUnit: [P.spacing, P.height, P.depth, P.aisle], uLight: [...c(P.light), P.lightIntensity], uHall: [P.length, P.ceiling, P.lightSpacing, P.haze],
      uEmis: [pat, P.density, P.blink, P.reflect], uLed1: c(P.led1), uLed2: c(P.led2), uBody: c(P.body), uAccent: c(P.accent || '#ffb347'),
      uHero: [P.heroZ, P.heroSide, glow, P.floor === 'tiles' ? 0 : 1]};
  },
  fog() { return [.004, .005, .007, .018]; },
  camera(P, s, preset) {
    const K = Film.kit, z = P.heroZ, sd = P.heroSide, face = sd * P.aisle * .5, y = Math.min(1.4, P.height * .65);
    const presets = {
      dolly: [[0, .45, -3, 0, 1, 10, 60], [0, .9, z * .35, 0, 1.3, z * .35 + 8, 56], [-sd * .15, 1.4, z - 4, sd * .3, y, z + 2, 52], [-sd * .45, y + .1, z - 1.3, face, y, z, 44], [-sd * .38, y, z - .75, face, y, z, 38]],
      crane: [[0, P.ceiling - .35, -2, 0, 1, 14, 58], [0, P.ceiling - .6, z * .4, 0, 1.2, z + 6, 54], [-sd * .3, 1.8, z - 3, sd * .2, y, z + 1, 50], [-sd * .4, y + .1, z - .9, face, y, z, 40]],
      push: [[0, 1.5, -2, 0, 1.4, 30, 54], [0, 1.5, z * .5, 0, 1.4, 40, 52], [0, 1.45, z, 0, 1.4, 50, 50]],
      default: null,
    };
    const keys = presets[preset] || presets.dolly;
    const v = K.fly(keys, K.ease.io(s.u), s.t, .03);
    const hero = [face, y, z], pull = K.ease.io(K.sat(s.bt(1) / Math.max(3, (s.sc._beats[1] ? s.sc._beats[1].dur : 6) * .8)));
    v.focus = K.mix(7, K.v3.dist(v.ro, hero), pull); v.aper = K.mix(2.5, 14, pull);
    return v;
  },
});
