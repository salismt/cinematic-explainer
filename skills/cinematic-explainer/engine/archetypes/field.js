/* field: many glowing particles that rearrange themselves. Crowds, money, patients, molecules, votes.
   groups: [{share, color}] split the particles; `hero` (a particle index) or `heroGroup` takes the accent.
   formations, one per beat: drift, cluster (around `attractors`), line (a queue), ring, split (groups side by side), grid.
   2D with depth of field: particles sit at random depths, far ones small and soft, near ones large and blurred. */
Film.archetype('field', {
  kind: '2d', scrim: 1, hud: true, captions: true,
  defaults: {count: 180, groups: [{share: .7, color: '#5fb4ff'}, {share: .3, color: '#2ee6b0'}], hero: 7, heroGroup: -1,
    formations: ['drift', 'cluster'], attractors: [[-.45, .05], [.4, -.05]], accent: null, background: '#05070c'},
  glsl: `
uniform vec4 uF;            // count, formation A, formation B, mix
uniform vec4 uShare;        // cumulative shares of groups 0..2
uniform vec3 uG0, uG1, uG2, uAccent, uBg;
uniform vec4 uAt[4];        // attractors xy (+ unused)
uniform vec4 uHeroF;        // hero index, hero group, glow, number of attractors
float grp(float i){ float h = hash11(i * 3.7 + 1.); return h < uShare.x ? 0. : h < uShare.y ? 1. : 2.; }
vec2 form(float f, float i, float N, float g, float t){
  float h1 = hash11(i * 1.31), h2 = hash11(i * 7.17 + 3.), asp = uRes.x / uRes.y;
  vec2 home = vec2((h1 - .5) * asp * 1.05, (h2 - .5) * .95);
  if (f < .5) return home + .05 * vec2(sin(t * (.2 + h1 * .3) + h2 * 9.), cos(t * (.17 + h2 * .3) + h1 * 7.));
  if (f < 1.5){ int k = int(mod(i, max(uHeroF.w, 1.))); if (uHeroF.w > 1.5) k = int(g) % int(uHeroF.w); vec2 c = uAt[k].xy; float r = .2 * sqrt(hash11(i * 5.3)), a = hash11(i * 9.1) * 6.2832 + t * .1;
    return c + r * vec2(cos(a) * 1.2, sin(a)); }
  if (f < 2.5){ float x = (i / N - .5) * asp * 1.6; return vec2(x, .02 * sin(i * .7 + t)); }
  if (f < 3.5){ float a = i / N * 6.2832 + t * .05; return .32 * vec2(cos(a), sin(a)) + .01 * vec2(h1, h2); }
  if (f < 4.5){ return vec2((g - 1.) * asp * .32 + (h1 - .5) * .35, (h2 - .5) * .6); }
  float cols = ceil(sqrt(N * 1.8)), cx = mod(i, cols), cy = floor(i / cols); return vec2((cx / (cols - 1.) - .5) * asp * .8, (cy / ceil(N / cols) - .5) * .6); }
void main(){
  vec2 q = (gl_FragCoord.xy - .5 * uRes) / uRes.y; vec3 col = uBg * (1. - .5 * length(q));
  float N = uF.x, m = uF.w * uF.w * (3. - 2. * uF.w);
  for (int k = 0; k < 260; k++){ float i = float(k); if (i >= N) break;
    float g = grp(i), z = hash11(i * 2.9 + 7.), lag = hash11(i * 4.4) * .35, mm = clamp((m - lag) / (1. - lag + 1e-4), 0., 1.);
    vec2 p = mix(form(uF.y, i, N, g, uTime), form(uF.z, i, N, g, uTime), mm);
    p = p * (.8 + z * .35);
    bool hero = abs(i - uHeroF.x) < .5 || abs(g - uHeroF.y) < .5;
    vec3 c = g < .5 ? uG0 : g < 1.5 ? uG1 : uG2; if (hero) c = mix(c, uAccent, uHeroF.z);
    float blur = abs(z - .55) * .02, r = .0035 + z * .005 + blur, d = length(q - p);
    float a = smoothstep(r, r * .35 + blur * .3, d) * (.35 + .65 * (1. - abs(z - .55) * 1.4)) + exp(-d * d / (r * r * 9.)) * .25;
    col += c * a * (hero ? 1. + 2.5 * uHeroF.z : 1.); }
  o = vec4(col, 1e4); }`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h)), G = (P.groups || []).slice(0, 3);
    let acc = 0; const sh = G.map(g => (acc += g.share || 0)); while (sh.length < 3) sh.push(1); const tot = acc || 1;
    const F = {drift: 0, cluster: 1, line: 2, ring: 3, split: 4, grid: 5}, fm = P.formations || ['drift'];
    const b = Math.max(0, s.beat), fa = F[fm[Math.max(0, b - 1)]] ?? 0, fb = F[fm[Math.min(b, fm.length - 1)]] ?? 0;
    const mixv = b === 0 ? 1 : K.sat(s.bt(b) / 2.8), at = (P.attractors || []).slice(0, 4), A = [];
    at.forEach(a => A.push(a[0], a[1], 0, 0)); while (A.length < 16) A.push(0, 0, 0, 0);
    return {uF: [Math.min(260, P.count), b === 0 ? fb : fa, fb, mixv], uShare: [sh[0] / tot, sh[1] / tot, sh[2] / tot, 1],
      uG0: c((G[0] || {}).color || '#5fb4ff'), uG1: c((G[1] || {}).color || '#2ee6b0'), uG2: c((G[2] || {}).color || '#9aa3b2'),
      uAccent: c(P.accent || '#ffb347'), uBg: c(P.background), uAt: A, uHeroF: [P.hero ?? -1, P.heroGroup ?? -1, K.ease.io(K.sat((s.bt(s.n - 1) - .3) / 1.5)), at.length]};
  },
});
