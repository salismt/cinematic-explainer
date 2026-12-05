/* network: nodes joined by arcs of light, on a dotted globe or a dark plane.
   nodes: [{at: [lat, lon]}] on the globe, or [{at: [x, z]}] on the plane (units of 1 = plane half-width / 10).
   edges: [[a, b], ...]. Beat 1: traffic pulses run on every edge. Beat 2: `path` (edge indices in order)
   lights in the accent colour and one pulse rides it end to end. Up to 16 nodes and 16 edges. */
Film.archetype('network', {
  kind: '3d', far: 40, defaultCamera: 'orbit',
  defaults: {shape: 'globe', nodes: [{at: [1.35, 103.8]}, {at: [51.5, -.1]}, {at: [40.7, -74]}, {at: [35.7, 139.7]}, {at: [-33.9, 151.2]}, {at: [-23.5, -46.6]}, {at: [19.1, 72.9]}, {at: [50.1, 8.7]}],
    edges: [[0, 6], [6, 7], [7, 1], [1, 2], [0, 3], [3, 2], [0, 4], [2, 5], [7, 2]], path: [0, 1, 2], hero: 1,
    land: '#1c2a3a', edge: '#5fb4ff', accent: null, spin: .04},
  glsl: `
uniform vec4 uNode[16], uEdge[16];   // node: xyz, hero flag. edge: a, b, path order (0 = none), -
uniform vec4 uNet;                   // shape (0 globe, 1 plane), nodes, edges, path edges
uniform vec4 uProg;                  // traffic on, path 0..1, spin angle, -
uniform vec3 uLand, uEdgeC, uAccent;
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 nodeP(int i){ vec3 p = uNode[i].xyz; return uNet.x < .5 ? rotY(p, uProg.z) : p; }
vec2 map(vec3 p){ if (uNet.x < .5) return vec2(length(p) - 1., 1.); return vec2(p.y, 2.); }
vec3 arcPoint(vec3 a, vec3 b, float s){
  if (uNet.x < .5){ float ang = acos(clamp(dot(normalize(a), normalize(b)), -1., 1.)); vec3 m = normalize(mix(a, b, s)); return m * (1. + .22 * ang * sin(3.14159 * s)); }
  vec3 m = mix(a, b, s); m.y += length(b - a) * .28 * sin(3.14159 * s); return m; }
/* closest distance between the view ray and a segment, plus where along each it happens */
float raySeg(vec3 ro, vec3 rd, vec3 a, vec3 b, out float tr, out float sb){
  vec3 u = b - a; float L = length(u); u /= max(L, 1e-5); vec3 w = ro - a; float bb = dot(rd, u), d = dot(rd, w), e = dot(u, w), den = max(1. - bb * bb, 1e-5);
  tr = max((bb * e - d) / den, 0.); sb = clamp((e - bb * d) / den, 0., L); vec3 pr = ro + rd * tr, pb = a + u * sb; sb /= max(L, 1e-5); return length(pr - pb); }
vec3 arcs(vec3 ro, vec3 rd, float tmax){
  vec3 col = vec3(0.); int NE = int(uNet.z + .5), NP = int(uNet.w + .5);
  for (int e = 0; e < 16; e++){ if (e >= NE) break;
    vec4 E = uEdge[e]; vec3 a = nodeP(int(E.x + .5)), b = nodeP(int(E.y + .5)); float order = E.z;
    bool onPath = order > .5 && uProg.y > .001; float seed = hash11(float(e) * 7.3);
    vec3 prev = arcPoint(a, b, 0.);
    for (int k = 1; k <= 12; k++){ float s1 = float(k) / 12.; vec3 cur = arcPoint(a, b, s1); float tr, sb; float d = raySeg(ro, rd, prev, cur, tr, sb);
      if (tr < tmax){ float s = (float(k - 1) + sb) / 12., w = .004 + tr * .0018; float line = exp(-d * d / (w * w));
        vec3 c = uEdgeC * .22 * uProg.x;
        if (uProg.x > .001){ float ph = fract(uTime * (.18 + .2 * seed) + seed); c += uEdgeC * exp(-pow((s - ph) * 14., 2.)) * 2.2 * uProg.x; }
        if (onPath){ float lp = uProg.y * float(NP) - (order - 1.); c = mix(c, uAccent * .5, step(0., lp)); c += uAccent * exp(-pow((s - clamp(lp, 0., 1.)) * 10., 2.)) * 6. * step(0., lp) * step(lp, 1.); }
        col += c * line; }
      prev = cur; } }
  int NN = int(uNet.y + .5);
  for (int i = 0; i < 16; i++){ if (i >= NN) break; vec3 q = nodeP(i); vec3 w = q - ro; float tq = dot(w, rd); if (tq < 0. || tq > tmax + .05) continue;
    float d = length(w - rd * tq), r = .012 + tq * .0025; vec3 c = uNode[i].w > .5 && uProg.y > .001 ? uAccent * 3. : uEdgeC * 1.4;
    if (uNet.x < .5 && dot(normalize(q), normalize(ro - q)) < -.05) continue;
    col += c * (exp(-d * d / (r * r)) * 1.5 + exp(-d * d / (r * r * 12.)) * .25); }
  return col; }
vec3 sky(vec3 rd){ vec3 c = vec3(.002, .003, .006) + vec3(.01, .02, .04) * pow(max(rd.y + .3, 0.), 2.); return c + arcs(uRo, rd, 1e5); }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  vec3 col;
  if (id < 1.5){ vec3 q = rotY(p, -uProg.z); float lat = asin(clamp(q.y, -1., 1.)), lon = atan(q.z, q.x);
    vec2 g = vec2(lon, lat) * vec2(60., 60.) / 3.14159; vec2 gi = floor(g), gf = fract(g) - .5;
    float land = smoothstep(.5, .56, fbm(vec2(lon * 1.3, lat * 2.1) + 3.7)), dotm = smoothstep(.3, .18, length(gf)) * smoothstep(.04, .015, t * gPx * 20.);
    vec3 base = vec3(.004, .007, .012);
    col = base + uLand * land * (dotm * 1.6 + .08);
    float fr = pow(1. - max(dot(n, -rd), 0.), 3.); col += uEdgeC * fr * .35; }
  else { vec2 g = abs(fract(p.xz * 2.) - .5); float line = smoothstep(.03, .0, min(g.x, g.y)) * smoothstep(.05, .01, t * gPx * 2.);
    col = vec3(.003, .004, .007) + uLand * line * .6 * exp(-t * .05); }
  return col + arcs(uRo, rd, t); }
`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h)), globe = P.shape !== 'plane';
    const N = [], E = []; const nodes = (P.nodes || []).slice(0, 16), edges = (P.edges || []).slice(0, 16), path = P.path || [];
    nodes.forEach((nd, i) => { let p;
      if (globe) { const la = nd.at[0] * Math.PI / 180, lo = nd.at[1] * Math.PI / 180; p = [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)]; }
      else p = [nd.at[0] * .5, 0, nd.at[1] * .5];
      N.push(...p, i === P.hero ? 1 : 0); });
    edges.forEach((e, i) => { const o = path.indexOf(i); E.push(e[0], e[1], o >= 0 ? o + 1 : 0, 0); });
    while (N.length < 64) N.push(0, 0, 0, 0); while (E.length < 64) E.push(0, 0, 0, 0);
    const b1 = s.bt(1), d1 = s.sc._beats[1] ? s.sc._beats[1].dur : 8;
    return {uNode: N, uEdge: E, uNet: [globe ? 0 : 1, nodes.length, edges.length, path.length],
      uProg: [K.ease.io(K.sat(s.t / 2)), K.sat((b1 - .8) / Math.max(2, d1 * .7)), s.t * P.spin, 0],
      uLand: c(P.land), uEdgeC: c(P.edge), uAccent: c(P.accent || '#ffb347')};
  },
  fog() { return [0, 0, 0, 0]; },
  camera(P, s, preset) {
    const K = Film.kit, globe = P.shape !== 'plane';
    if (globe) {
      const hero = (P.nodes || [])[P.hero], la = hero ? hero.at[0] * Math.PI / 180 : .4, lo = hero ? hero.at[1] * Math.PI / 180 : 0;
      const k = K.ease.io(K.sat(s.bt(1) / 6)), spin = s.t * P.spin;
      const az = K.mix(lo - .9 - spin * .2, lo - spin - .2, preset === 'close' ? K.ease.io(s.u) : k), el = K.mix(.35, la * .7, k), R = K.mix(3.4, 2.3, preset === 'close' ? K.ease.io(s.u) : k);
      const ro = [Math.cos(el) * Math.cos(-az) * R, Math.sin(el) * R, Math.cos(el) * Math.sin(-az) * R];
      return {ro, ta: [0, 0, 0], fov: 40, roll: Math.sin(s.t * .2) * .01, focus: R - 1, aper: 4};
    }
    const keys = [[-6, 5, -7, 0, 0, 0, 50], [-3, 3, -5, 0, 0, .5, 48], [-1, 1.6, -3.2, 0, .2, 1, 44]];
    const v = K.fly(keys, K.ease.io(s.u), s.t, .02); v.focus = K.v3.dist(v.ro, [0, 0, 0]); v.aper = 5; return v;
  },
});
