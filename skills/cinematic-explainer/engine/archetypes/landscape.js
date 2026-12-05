/* landscape: open ground, one structure, a sky by time of day.
   structure: tower (lattice with dishes), building (lit windows), turbine (rotating blades), none.
   chain: a line of distant blinking lights toward the horizon (more of the same structure, compressed).
   beam: on beat 2 a beam of light leaves the top toward the chain, with a packet riding it. Units: metres. */
Film.archetype('landscape', {
  kind: '3d', far: 1600, defaultCamera: 'rise',
  defaults: {structure: 'tower', height: 110, base: 7, top: 1.25, sky: 'blue-hour', hills: 18, ground: '#1b1f1a',
    chain: 8, chainSpacing: 160, chainAngle: -.15, beam: true, windows: '#ffd9a0', light: '#ff3b2f', accent: null},
  glsl: `
uniform vec4 uS;      // structure type, height, base half-width, top half-width
uniform vec4 uSky;    // type, hills, chain count, chain spacing
uniform vec4 uBeam;   // on 0..1, packet 0..1, chain angle, -
uniform vec3 uGround, uWin, uRed, uAccent;
float H(){ return uS.y; }
float halfW(float y){ return mix(uS.z, uS.w, clamp(y / H(), 0., 1.)); }
float terrain(vec2 q){ float d = length(q); float h = (fbm(q * .004) - .45) * uSky.y * smoothstep(60., 400., d); return h - 2. + .3 * vnoise(q * .3); }
float sdSeg(vec3 p, vec3 a, vec3 b){ vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float sdSeg2(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float tower(vec3 p){
  float rm = max(.12, gPx * length(p - uRo) * .6);
  vec3 q = vec3(abs(p.x), p.y, abs(p.z)); float w0 = uS.z, w1 = uS.w;
  float d = sdCapsule(q, vec3(w0, 0., w0), vec3(w1, H(), w1), rm * 1.6);
  if (p.y > -1. && p.y < H()){ float face = q.x > q.z ? p.z : p.x, off = max(q.x, q.z) - halfW(p.y);
    float S = 6.5, y0 = floor(p.y / S) * S, a = halfW(y0), b = halfW(y0 + S); vec2 l = vec2(face, p.y - y0);
    float e = min(min(sdSeg2(l, vec2(-a, 0.), vec2(b, S)), sdSeg2(l, vec2(a, 0.), vec2(-b, S))), sdSeg2(l, vec2(-a, 0.), vec2(a, 0.)));
    d = min(d, length(vec2(e, off)) - rm); }
  d = min(d, sdCapsule(p, vec3(0., H(), 0.), vec3(0., H() + 8., 0.), max(.15, rm)));
  vec3 dq = p - vec3(0., H() - 3., 0.); dq.x = abs(dq.x) - w1 - .7; d = min(d, sdCylY(dq.yxz, 1.5, .45) - .05);
  vec3 dq2 = p - vec3(0., H() - 9., 0.); dq2.z = abs(dq2.z) - w1 - .7; d = min(d, sdCylY(dq2.yzx, 1.2, .4) - .05);
  return d; }
float building(vec3 p){ return sdBox(p - vec3(0., H() * .5, 0.), vec3(uS.z * 2., H() * .5, uS.z * 1.4)); }
float turbine(vec3 p){ float d = sdCapsule(p, vec3(0.), vec3(0., H(), 0.), mix(2., 1., p.y / H()));
  vec3 n = p - vec3(0., H(), 1.5); d = min(d, sdBox(n, vec3(1.6, 1.6, 4.)) - .5);
  vec3 r = p - vec3(0., H(), -2.8); float a = atan(r.y, r.x) + uTime * .9; float sec = 2.0944; a = mod(a + sec * .5, sec) - sec * .5;
  vec2 rr = length(r.xy) * vec2(cos(a), sin(a)); d = min(d, sdCapsule(vec3(rr, r.z), vec3(1., 0., 0.), vec3(H() * .45, 0., 0.), .9 - .6 * clamp(rr.x / (H() * .45), 0., 1.)));
  return d; }
vec2 map(vec3 p){
  vec2 r = vec2((p.y - terrain(p.xz)) * .6, 1.);
  float bound = length(p.xz) - max(uS.z * 3., H() * .5) - 6.; if (bound > 4.) return vec2(min(r.x, bound), r.x < bound ? 1. : 0.);
  float ty = uS.x, d = 1e9;
  if (ty < .5) d = tower(p); else if (ty < 1.5) d = building(p); else if (ty < 2.5) d = turbine(p);
  return opU(r, vec2(d, 2.)); }
vec3 sunDir(){ float ty = uSky.x; return normalize(ty < .5 ? vec3(-.8, -.04, .6) : ty < 1.5 ? vec3(-.6, -.3, .7) : ty < 2.5 ? vec3(-.9, .06, .4) : vec3(-.4, .5, .3)); }
vec3 sky(vec3 rd){
  float ty = uSky.x, y = rd.y; vec3 s = sunDir(); float sd = max(dot(rd, normalize(vec3(s.x, max(s.y, .02), s.z))), 0.);
  vec3 zen, hor; if (ty < .5){ zen = vec3(.02, .045, .12); hor = vec3(.32, .2, .22); } else if (ty < 1.5){ zen = vec3(.002, .004, .012); hor = vec3(.02, .03, .05); }
  else if (ty < 2.5){ zen = vec3(.08, .12, .25); hor = vec3(1., .55, .3); } else { zen = vec3(.25, .35, .5); hor = vec3(.6, .62, .65); }
  vec3 c = mix(hor, zen, pow(smoothstep(-.05, .6, y), .6)); c += hor * pow(sd, 8.) * .8 + vec3(1., .7, .4) * pow(sd, 200.) * (ty > 1.5 && ty < 2.5 ? 6. : 0.);
  if (ty < 1.5){ vec2 st = rd.xz / max(rd.y, .05) * 30.; float star = step(.997, hash21(floor(st))) * smoothstep(.0, .3, y); c += star * (ty < .5 ? .2 : .6); }
  c *= 1.1 - .2 * smoothstep(0., .02, -y);
  /* distant chain of structure lights */
  float ang = uBeam.z; vec3 dir = normalize(vec3(cos(ang), 0., sin(ang)));
  for (int k = 1; k <= 16; k++){ if (float(k) > uSky.z) break; vec3 lp = dir * float(k) * uSky.w + vec3(0., H() * .92, 0.); vec3 v = normalize(lp - uRo);
    float a = acos(clamp(dot(v, rd), -1., 1.)); float bl = .55 + .45 * step(.5, fract(uTime * .5 + float(k) * .37));
    c += uRed * exp(-a * a / (2.5e-7 * (1. + float(k) * .6))) * 4. * bl / (1. + float(k) * .3); }
  return c; }
vec3 beamGlow(vec3 ro, vec3 rd, float tmax){
  if (uBeam.x < .001) return vec3(0.);
  float ang = uBeam.z; vec3 dir = normalize(vec3(cos(ang), 0., sin(ang))); vec3 a = vec3(0., H() - 3., 0.), b = dir * uSky.z * uSky.w + vec3(0., H() * .92, 0.);
  vec3 u = normalize(b - a); float L = length(b - a); vec3 w0 = ro - a; float bb = dot(rd, u), d = dot(rd, w0), e = dot(u, w0), den = 1. - bb * bb;
  float tr = (bb * e - d) / max(den, 1e-4), sb = clamp((e - bb * d) / max(den, 1e-4), 0., L); tr = max(tr, 0.);
  if (tr > tmax) return vec3(0.);
  vec3 pr = ro + rd * tr, pb = a + u * sb; float dist = length(pr - pb), wdt = .6 + tr * .0025;
  float core = exp(-dist * dist / (wdt * wdt)) * uBeam.x, pk = exp(-pow((sb - uBeam.y * L) / (8. + tr * .01), 2.)) * step(.001, uBeam.y) * step(uBeam.y, .999);
  return uAccent * (core * .35 + pk * core * 6.) * exp(-sb * .0015); }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  vec3 s = sunDir(), alb, em = vec3(0.); float rough = .8, metal = 0.; float ty = uSky.x;
  vec3 skyAmb = sky(normalize(n + vec3(0., .4, 0.))) * .6;
  if (id < 1.5){ alb = uGround * (.6 + .5 * fbm(p.xz * .05)) * (.8 + .2 * vnoise(p.xz * 2.)); }
  else { alb = vec3(.45, .46, .48); metal = .6; rough = .45;
    if (uS.x > .5 && uS.x < 1.5){ vec2 g = vec2(p.x + p.z, p.y) / vec2(2.4, 3.6); vec2 gi = floor(g), gf = fract(g);
      float win = step(.18, gf.x) * step(gf.x, .82) * step(.2, gf.y) * step(gf.y, .75); alb = vec3(.05); metal = 0.;
      em = uWin * win * step(hash21(gi), .55) * (.7 + .6 * hash21(gi + 7.)) * 1.5; }
    float tip = smoothstep(1.5, .5, length(p - vec3(0., H() + 8., 0.))); em += uRed * tip * 30. * step(.5, fract(uTime * .5)); }
  float sh = softShadow(p + n * .2, normalize(vec3(s.x, max(s.y, .05), s.z)), 8., 200.);
  vec3 sunC = ty < .5 ? vec3(.9, .5, .45) * .3 : ty < 1.5 ? vec3(.3, .35, .5) * .15 : ty < 2.5 ? vec3(1., .6, .35) * 2. : vec3(1., .95, .9) * 2.2;
  vec3 col = lightUp(alb, rough, metal, n, -rd, normalize(vec3(s.x, max(s.y, .05), s.z)), sunC * sh) + alb * skyAmb * ambOcc(p, n, 1.5);
  return col + em + beamGlow(uRo, rd, t); }
`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h));
    const st = {tower: 0, building: 1, turbine: 2, none: 3}[P.structure] ?? 0, sky = {'blue-hour': 0, night: 1, dawn: 2, day: 3}[P.sky] ?? 0;
    const b1 = s.bt(1), d1 = s.sc._beats[1] ? s.sc._beats[1].dur : 8;
    return {uS: [st, P.height, P.base, P.top], uSky: [sky, P.hills, Math.min(16, P.chain), P.chainSpacing],
      uBeam: [P.beam ? K.ease.io(K.sat((b1 - .5) / 1.5)) : 0, P.beam ? K.sat((b1 - 2) / Math.max(2, d1 * .55)) : 0, P.chainAngle, 0],
      uGround: c(P.ground), uWin: c(P.windows), uRed: c(P.light), uAccent: c(P.accent || '#ffb347')};
  },
  fog(P) { const f = {'blue-hour': [.12, .09, .13], night: [.01, .015, .025], dawn: [.5, .32, .22], day: [.5, .53, .56]}[P.sky] || [.12, .09, .13]; return [...f, .0012]; },
  camera(P, s, preset) {
    const K = Film.kit, Hh = P.height, a = P.chainAngle, dx = Math.cos(a), dz = Math.sin(a);
    const presets = {
      rise: [[Hh * .45, 3, Hh * .25, 0, Hh * .3, 0, 56], [Hh * .42, Hh * .4, Hh * .22, 0, Hh * .55, 0, 56], [Hh * .36, Hh * .92, Hh * .2, 0, Hh * .92, 0, 52],
        [-dz * Hh * .15 - dx * Hh * .12, Hh * 1.02, dx * Hh * .15 - dz * Hh * .12, dx * Hh * .6, Hh * .95, dz * Hh * .6, 50], [-dx * Hh * .2, Hh * .97, -dz * Hh * .2 + 2, dx * Hh * 1.2, Hh * .9, dz * Hh * 1.2, 48]],
      orbit: [0, 1, 2, 3, 4].map(i => { const t = 2.2 - i * .35; return [Math.cos(t) * Hh * 1.3, Hh * (.25 + i * .12), Math.sin(t) * Hh * 1.3, 0, Hh * .55, 0, 48]; }),
      flyover: [[dx * Hh * 4 + 20, Hh * 1.6, dz * Hh * 4 - 30, 0, Hh * .6, 0, 50], [dx * Hh * 2, Hh * 1.3, dz * Hh * 2 - 20, 0, Hh * .7, 0, 50], [dx * Hh * .6, Hh * 1.1, dz * Hh * .6 - 12, 0, Hh * .8, 0, 48]],
      horizon: [[-dx * 14, Hh * .98, -dz * 14 + 3, dx * Hh * 2, Hh * .9, dz * Hh * 2, 46], [-dx * 6, Hh * 1.0, -dz * 6 + 2, dx * Hh * 3, Hh * .9, dz * Hh * 3, 42]],
    };
    const v = K.fly(presets[preset] || presets.rise, K.ease.io(s.u), s.t, Hh * .002);
    v.focus = 40; v.aper = 0; return v;
  },
});
