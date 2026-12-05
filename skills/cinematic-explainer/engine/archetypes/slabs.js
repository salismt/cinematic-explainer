/* slabs: data as a physical object. Each item is a pane of edge-lit glass standing in a queue;
   each column is a category (a price level, a ranking, a budget line). Columns before `split` use colorA, the rest colorB.
   highlight [column, position] is "ours", in the accent colour. Beat 1: some panes flicker out (churn).
   Beat 2: the panes ahead of ours drain away and ours moves to the front. Units: metres. */
Film.archetype('slabs', {
  kind: '3d', far: 80, defaultCamera: 'sweep',
  defaults: {columns: [3, 6, 9, 12, 14, 0, 13, 11, 8, 6, 4, 2], split: 6, highlight: [4, 9], gap: 1.6, depth: .62, paneW: 1.1, paneH: 1.5,
    colorA: '#2ee6b0', colorB: '#ff8a3d', churn: .35, accent: null},
  glsl: `
uniform float uCnt[24]; uniform vec4 uG;   // columns, gap, depth, split
uniform vec4 uPane;                        // w, h, churn, drain 0..1
uniform vec4 uHi;                          // col, pos, glow, -
uniform vec3 uColA, uColB, uAccent;
float cnt(float c){ int i = int(clamp(c, 0., 23.)); return uCnt[i]; }
float drainPos(float c){ return abs(c - uHi.x) < .5 ? uPane.w * uHi.y : 0.; }
/* column c sits at x = (c - (n-1)/2) * gap; pane k of a column sits at z = (k - drain) * depth */
void cell(vec3 p, out float c, out float k, out float lx, out float lz){
  float cf = p.x / uG.y + (uG.x - 1.) * .5; c = floor(cf + .5); lx = (cf - c) * uG.y;
  float zz = p.z / uG.z + drainPos(c); k = floor(zz + .5); lz = (zz - k) * uG.z; }
bool paneExists(float c, float k){ return c >= 0. && c <= uG.x - 1. && k >= 0. && k < cnt(c) && k >= drainPos(c) - .5; }
vec2 map(vec3 p){
  vec2 r = vec2(p.y, 1.);
  float c, k, lx, lz; cell(p, c, k, lx, lz);
  float d;
  if (paneExists(c, k)) d = sdBox(vec3(lx, p.y - uPane.y * .5 - .02, lz), vec3(uPane.x * .5, uPane.y * .5, .018)) - .006;
  else d = max(min(uG.z * .5 - abs(lz), uG.y * .5 - abs(lx)), .02);
  d = max(d, max(p.y - uPane.y - .1, abs(p.x) - uG.x * uG.y * .5));   /* above the panes or beside the grid: step freely */
  return opU(r, vec2(d, 2.)); }
vec3 paneColor(float c){ return c < uG.w ? uColA : uColB; }
vec3 shadeP(vec3 p, vec3 n, vec3 rd, float id, float t){
  float px = t * gPx;
  if (id < 1.5){ /* black glossy floor */
    vec3 alb = vec3(.012); return alb * (.3 + .7 * n.y) * .5; }
  float c, k, lx, lz; cell(p, c, k, lx, lz);
  vec2 q = vec2(lx / (uPane.x * .5), (p.y - .02) / uPane.y * 2. - 1.);
  float edge = max(abs(q.x), abs(q.y)); float rim = smoothstep(.9, .985, edge) + smoothstep(.5, 1., abs(n.z) < .5 ? 1. : 0.);
  bool hero = abs(c - uHi.x) < .5 && abs(k - uHi.y) < .5; vec3 col = hero ? uAccent : paneColor(c);
  float life = 1.; if (!hero){ float h = hash21(vec2(c, k)); float blink = step(uPane.z * .5, fract(h * 7.1 + floor(uTime * (.4 + h))) ); life = mix(1., blink, step(h, uPane.z)); }
  float glow = hero ? 1. + uHi.z * 1.4 : 1.; float depthFade = exp(-max(k - drainPos(c), 0.) * .08);
  vec3 body = col * .025 * depthFade + col * .08 * pow(1. - abs(dot(n, -rd)), 3.);
  return (body + col * rim * .9 * glow * depthFade) * life; }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  vec3 c = shadeP(p, n, rd, id, t);
  if (id < 1.5){ vec3 r = normalize(reflect(rd, n) + jitter3() * .02); float id2; vec3 o2 = p + n * .01; float t2 = marchFast(o2, r, 30., id2);
    if (id2 > 1.5){ vec3 p2 = o2 + r * t2; c += shadeP(p2, calcNormal(p2, .002), r, id2, t + t2) * .55 * exp(-t2 * .08); } }
  return c; }
vec3 sky(vec3 rd){ return vec3(.002, .0025, .004); }
`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h)), cols = (P.columns || []).slice(0, 24); const arr = cols.concat(Array(24 - cols.length).fill(0));
    const b1 = s.bt(1), d1 = s.sc._beats[1] ? s.sc._beats[1].dur : 8, hi = P.highlight || [-1, 0];
    const drain = K.ease.io(K.sat((b1 - 1.5) / Math.max(2, d1 * .6)));
    return {uCnt: arr, uG: [cols.length, P.gap, P.depth, P.split], uPane: [P.paneW, P.paneH, s.beat >= 0 ? P.churn : 0, hi[1] > 0 ? drain : 0],
      uHi: [hi[0], hi[1], K.ease.io(K.sat(b1 / 2)), 0], uColA: c(P.colorA), uColB: c(P.colorB), uAccent: c(P.accent || '#ffb347')};
  },
  fog() { return [.002, .0025, .004, .02]; },
  camera(P, s, preset) {
    const K = Film.kit, n = (P.columns || []).length, hi = P.highlight || [0, 0], hx = (hi[0] - (n - 1) / 2) * P.gap, hy = P.paneH * .55;
    const b1 = s.bt(1), d1 = s.sc._beats[1] ? s.sc._beats[1].dur : 8, drain = hi[1] > 0 ? K.ease.io(K.sat((b1 - 1.5) / Math.max(2, d1 * .6))) : 0;
    const hz0 = hi[1] * P.depth, hz = (hi[1] - drain * hi[1]) * P.depth, W = n * P.gap;
    const presets = {
      sweep: [[0, 11, -13, 0, .5, 7, 50], [-W * .05, 4.2, -7, hx * .3, 1, 9, 50], [hx * .4, 1.9, -2.6, hx, 1.1, hz0 + 2, 48], [hx - P.gap * .5, 1.6, hz0 - 2.4, hx, hy, hz0, 44], [hx - P.gap * 1.1, 1.7, -3.4, hx, hy, 0, 40]],
      queue: [[hx + .2, 1.3, hz0 + 9, hx, 1, 0, 44], [hx + .4, 1.2, hz0 + 4, hx, 1, 0, 42], [hx + .8, 1.1, hz0 * .5 + 1, hx, hy, 0, 40], [hx + 1.4, 1.0, -1.6, hx, hy, .3, 38]],
      top: [[0, 22, -4, 0, 0, 4, 46], [hx * .5, 12, -6, hx, 0, 4, 46], [hx, 5, -4, hx, .6, 2, 44]],
    };
    const v = K.fly(presets[preset] || presets.sweep, K.ease.io(s.u), s.t, .04);
    v.focus = K.v3.dist(v.ro, [hx, hy, hz]); v.aper = 4; return v;
  },
});
