/* city: night blocks with lit windows and car lights moving along the streets.
   Markets, populations, institutions: anything that is "many places at once". The hero building at the
   centre takes the accent colour on beat 2. Units: metres. */
Film.archetype('city', {
  kind: '3d', far: 900, defaultCamera: 'flyover',
  defaults: {block: 34, street: 12, maxHeight: 140, lit: .45, windows: '#ffd59a', heroHeight: 190, traffic: .8, haze: '#2a3550', accent: null},
  glsl: `
uniform vec4 uCity;   // block, street, max height, lit ratio
uniform vec4 uHeroC;  // hero height, glow 0..1, traffic, -
uniform vec3 uWin, uHaze, uAccent;
float bh(vec2 ci){ if (ci.x == 0. && ci.y == 0.) return uHeroC.x; float h = hash21(ci + 4.1); float d = length(ci);
  return uCity.z * (.15 + .85 * pow(h, 2.5)) * (1.1 - .5 * smoothstep(3., 14., d)); }
vec2 map(vec3 p){
  vec2 r = vec2(p.y, 1.);
  float B = uCity.x; vec2 ci = floor(p.xz / B + .5), l = p.xz - ci * B; float hw = (B - uCity.y) * .5;
  float h = bh(ci); float d = sdBox(vec3(l.x, p.y - h * .5, l.y), vec3(hw * (.75 + .25 * hash21(ci + 9.)), h * .5, hw * (.75 + .25 * hash21(ci + 2.))));
  float cellEdge = B * .5 - max(abs(l.x), abs(l.y)) + .5;
  return opU(r, vec2(min(d, cellEdge), d < cellEdge ? 2. : 0.)); }
vec3 sky(vec3 rd){ float y = rd.y; vec3 c = mix(uHaze * .5, vec3(.003, .005, .012), smoothstep(-.02, .35, y)); vec2 st = rd.xz / max(y, .05) * 40.;
  c += step(.998, hash21(floor(st))) * smoothstep(.1, .4, y) * .3; return c; }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  float B = uCity.x, px = t * gPx; vec3 col;
  if (id < 1.5){ vec2 ci = floor(p.xz / B + .5), l = p.xz - ci * B; float hw = (B - uCity.y) * .5;
    float street = step(hw, max(abs(l.x), abs(l.y)));
    col = vec3(.008, .009, .011) * (1. + 2. * street);
    if (uHeroC.z > .01 && street > .5){ bool alongX = abs(l.y) > hw; float lane = alongX ? l.y : l.x, run = alongX ? p.x : p.z, side = sign(lane);
      float seed = hash21(ci + (alongX ? 3. : 7.)), sp = 12. + 10. * seed, ph = fract((run * side + uTime * sp) / 22. + seed);
      float car = smoothstep(.0, .02, ph) * smoothstep(.12, .03, ph) * smoothstep(1.2, .2, abs(abs(lane) - B * .5 + uCity.y * .5 - 2.5));
      col += (side > 0. ? vec3(1., .9, .75) * 2. : vec3(1., .12, .08) * 1.4) * car * uHeroC.z; } }
  else { vec2 ci = floor(p.xz / B + .5); bool hero = ci.x == 0. && ci.y == 0.;
    vec2 fc = abs(n.x) > .5 ? vec2(p.z, p.y) : vec2(p.x, p.y); vec2 g = fc / vec2(3.2, 3.6), gi = floor(g), gf = fract(g);
    float win = step(.2, gf.x) * step(gf.x, .8) * step(.25, gf.y) * step(gf.y, .8) * step(.01, abs(n.y - 1.));
    float on = step(hash21(gi + ci * 17.), uCity.w) * (.6 + .6 * hash21(gi + ci * 5.));
    vec3 wc = hero ? mix(uWin, uAccent, uHeroC.y) : uWin;
    float far = smoothstep(.0, .25, px / 3.); win = mix(win, .45, far);
    col = vec3(.012, .013, .016) * (.4 + .6 * n.y) + wc * win * on * (hero ? 1.4 + 2.5 * uHeroC.y : 1.1);
    col += uHaze * .03 * max(n.y, 0.); }
  return col; }
`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h));
    return {uCity: [P.block, P.street, P.maxHeight, P.lit], uHeroC: [P.heroHeight, K.ease.io(K.sat((s.bt(1) - .5) / 2)), P.traffic, 0],
      uWin: c(P.windows), uHaze: c(P.haze), uAccent: c(P.accent || '#ffb347')};
  },
  fog(P) { const h = Film.kit.lin(Film.kit.hexRGB(P.haze)); return [h[0] * .5, h[1] * .5, h[2] * .5, .0025]; },
  camera(P, s, preset) {
    const K = Film.kit, H = P.heroHeight, B = P.block;
    const presets = {
      flyover: [[-B * 9, H * 2.2, -B * 11, 0, H * .3, 0, 50], [-B * 6, H * 1.6, -B * 7, 0, H * .45, 0, 48], [-B * 3, H * 1.1, -B * 3.6, 0, H * .65, 0, 46], [-B * 1.5, H * .95, -B * 1.9, 0, H * .7, 0, 42]],
      street: [[-B * .5, 3, -B * 8, -B * .5, 8, B * 2, 56], [-B * .5, 4, -B * 3, -B * .2, 20, 0, 56], [-B * .5, 6, -B * 1.2, 0, H * .6, 0, 58]],
      orbit: [0, 1, 2, 3].map(i => { const a = 3.6 + i * .3; return [Math.cos(a) * B * 5, H * 1.1, Math.sin(a) * B * 5, 0, H * .55, 0, 44]; }),
    };
    const v = K.fly(presets[preset] || presets.flyover, K.ease.io(s.u), s.t, .4);
    v.focus = K.v3.dist(v.ro, [0, H * .6, 0]); v.aper = 1.5; return v;
  },
});
