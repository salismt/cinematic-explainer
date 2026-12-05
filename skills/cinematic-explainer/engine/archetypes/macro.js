/* macro: a hero object on a surface, shot close with shallow focus.
   Build the object from up to 12 parts (box, cyl, sphere, capsule, torus), each optionally repeated in a grid.
   A signal can travel along `path` (points on the surface) during beat 2, in the accent colour.
   Surfaces: pcb, wood, slate, paper, metal, glass. Units: centimetres (any consistent unit works; set `scale`). */
Film.archetype('macro', {
  kind: '3d', far: 70, defaultCamera: 'orbit',
  defaults: {
    surface: 'pcb', surfaceColor: null, scale: 1, hero: [0, .3, 0], heroPart: 1,
    parts: [
      {type: 'box', pos: [0, .07, 0], size: [2.3, .07, 2.3], mat: 'plastic', color: '#0b0d0c'},
      {type: 'box', pos: [0, .25, 0], size: [1.9, .09, 1.9], mat: 'metal', color: '#9c9a95', rough: .32, round: .03, print: true},
      {type: 'box', pos: [0, .03, 0], size: [.07, .03, .04], mat: 'gold', color: '#d4a24a', repeat: [26, .26, 1, 0], ring: 3.4},
      {type: 'box', pos: [-5.2, .45, 0], size: [1.6, .45, .9], mat: 'metal', color: '#b4b4b8', rough: .3},
      {type: 'cyl', pos: [0, .45, -5.8], size: [.36, .45, 0], mat: 'metal', color: '#bdbdbd', repeat: [7, 1.1, 1, 0]},
      {type: 'box', pos: [4.6, .06, 0], size: [.7, .06, .5], mat: 'plastic', color: '#151515', repeat: [1, 0, 3, 1.5]},
    ],
    path: [[-5.2, .9], [-3.4, .9], [-2.4, .4], [-1, .4]],
    printText: 'NX-7 LOGIC\nA4471-B\n2626  TW', light: '#fff4e6', bokeh: ['#28ff7a', '#3f7dff', '#ffb347'],
  },
  glsl: `
uniform vec4 uA[12], uB[12], uC[12], uR[12];   // pos+type, size+mat, colour+rough, repeat nx stepx nz stepz
uniform vec4 uD[12];                            // round, ring radius, print, hero
uniform float uNP, uNPath, uPulse, uGlow, uScale;
uniform vec4 uPath[6];
uniform vec4 uSurf;                              // type, colour rgb
uniform vec3 uAccent, uKey, uBok1, uBok2, uBok3;
float partD(vec3 p, int i){
  vec4 A = uA[i], B = uB[i], R = uR[i], D = uD[i]; vec3 q = p - A.xyz;
  if (D.y > 0.){ /* ring: repeat around a square perimeter (pins, pads) */
    float m = max(abs(q.x), abs(q.z)); vec2 c = vec2(R.y, R.y); vec2 l = (fract(q.xz / c + .5) - .5) * c;
    float d = sdBox(vec3(l.x, q.y, l.y), B.xyz); return max(d, max(m - D.y, D.y * .78 - m)); }
  if (R.x > 1.){ float o = (R.x - 1.) * .5; q.x += o * R.y; q.x -= R.y * clamp(floor(q.x / R.y + .5), 0., R.x - 1.); }
  if (R.z > 1.){ float o = (R.z - 1.) * .5; q.z += o * R.w; q.z -= R.w * clamp(floor(q.z / R.w + .5), 0., R.z - 1.); }
  float ty = A.w;
  if (ty < .5) return sdBox(q, B.xyz - D.x) - D.x;
  if (ty < 1.5) return sdCylY(q, B.x, B.y) - .01;
  if (ty < 2.5) return length(q) - B.x;
  if (ty < 3.5) return sdCapsule(q, vec3(-B.y, 0., 0.), vec3(B.y, 0., 0.), B.x);
  return sdTorusY(q, B.x, B.y); }
vec2 map(vec3 p){
  vec2 r = vec2(sdBox(p + vec3(0., .1, 0.) * uScale, vec3(40., .1, 40.) * uScale), 1.);
  for (int i = 0; i < 12; i++){ if (float(i) >= uNP) break; r = opU(r, vec2(partD(p, i), 10. + float(i))); }
  return r; }
float pathDist(vec2 q, out float s, out float total){
  float best = 1e9, acc = 0.; s = 0.;
  for (int i = 0; i < 5; i++){ if (float(i) >= uNPath - 1.) break;
    vec2 a = uPath[i].xy, b = uPath[i + 1].xy, ba = b - a; float L = length(ba); float h = clamp(dot(q - a, ba) / (L * L), 0., 1.);
    float d = length(q - a - ba * h); if (d < best){ best = d; s = acc + h * L; } acc += L; }
  total = acc; return best; }
vec3 env(vec3 r, float ro){ vec3 L1 = normalize(vec3(-.45, .75, .45)), L2 = normalize(vec3(.65, .3, -.7)), L3 = normalize(vec3(.9, .25, .4));
  vec3 c = vec3(.006, .008, .012) + vec3(.05, .08, .14) * smoothstep(-.1, .9, r.y) * .5;
  c += uKey * smoothstep(.8 - ro * .5, .96, dot(r, L1)) * 6.; c += vec3(1., .5, .2) * smoothstep(.93 - ro * .4, .99, dot(r, L2)) * 3.;
  c += vec3(.3, .5, 1.) * smoothstep(.9 - ro * .4, .985, dot(r, L3)) * 1.5; return c; }
vec3 sky(vec3 rd){ vec3 c = vec3(.003, .004, .006) + vec3(.008, .01, .016) * smoothstep(-.2, .6, rd.y);
  vec2 a = vec2(atan(rd.z, rd.x), rd.y * 2.2) * 5.; vec2 ci = floor(a), f = fract(a) - .5, h = hash22(ci + 3.);
  float on = step(.62, hash21(ci + 17.)) * step(-.45, rd.y) * step(rd.y, .55);
  float d = length(f - (h - .5) * .4), R = .11 + .12 * h.x, disc = smoothstep(R, R * .85, d) * (.55 + .45 * smoothstep(R * .5, R, d));
  vec3 lc = h.y < .45 ? uBok1 : h.y < .8 ? uBok2 : uBok3; float bl = .6 + .4 * step(.4, hash11(ci.x + ci.y * 7. + floor(uTime * (1. + 3. * h.x))));
  return c + lc * disc * on * bl * .4; }
vec3 surface(vec3 p, float px, out float rough, out float metal){
  vec2 q = p.xz / uScale; float fade = smoothstep(.08, .015, px / uScale); rough = .5; metal = 0.; float ty = uSurf.x; vec3 alb = uSurf.yzw;
  if (ty < .5){ /* pcb */
    alb = uSurf.yzw; vec2 ci = floor(q / 1.1); float ang = floor(hash21(ci + 2.) * 4.) * .785398; vec2 d = vec2(cos(ang), sin(ang));
    float has = step(.3, hash21(ci + 9.)), tr = smoothstep(.34, .26, abs(fract(dot(q, vec2(-d.y, d.x)) / .075) - .5)) * has;
    alb = mix(alb, alb * 2.2 + .006, tr * fade + (1. - fade) * .3 * has); rough = .58;
    vec2 vq = fract(q / .31) - .5; float vr = length(vq), via = step(.75, hash21(floor(q / .31)));
    float ring = smoothstep(.17, .14, vr) * smoothstep(.06, .08, vr) * via * fade; alb *= 1. - .8 * smoothstep(.08, .06, vr) * via * fade;
    if (ring > .5){ alb = vec3(.95, .7, .3); metal = 1.; rough = .3; } }
  else if (ty < 1.5){ float g = fbm(vec2(q.x * .6, q.y * 9.)) + .3 * sin(q.y * 40. + fbm(q * 2.) * 6.); alb = uSurf.yzw * (.7 + .5 * g); rough = .55; }
  else if (ty < 2.5){ alb = uSurf.yzw * (.75 + .4 * fbm(q * 1.3)); rough = .7 - .3 * fbm(q * 5.); }
  else if (ty < 3.5){ alb = uSurf.yzw * (.92 + .08 * fbm(q * 18.)); rough = .9; }
  else if (ty < 4.5){ alb = uSurf.yzw; metal = 1.; rough = .28 + .15 * vnoise(vec2(q.x * 200., q.y * 3.)); }
  else { alb = uSurf.yzw * .4; rough = .08; }
  return alb; }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  float px = t * gPx; vec3 alb, em = vec3(0.); float rough = .5, metal = 0.;
  if (id < 9.5){ alb = surface(p, px, rough, metal);
    if (uNPath > 1.){ float s, tot; float d = pathDist(p.xz, s, tot); float w = .045 * uScale;
      float line = smoothstep(w, w * .3, d); em += uAccent * line * .25;
      float head = uPulse * (tot + 1.5 * uScale) - .75 * uScale; em += uAccent * line * exp(-pow((s - head) / (.45 * uScale), 2.)) * 9. * step(.001, uPulse) * step(uPulse, .999);
      alb = mix(alb, vec3(.95, .7, .3), line * .6); metal = max(metal, line); } }
  else { int i = int(id - 10. + .5); vec4 B = uB[i], C = uC[i], D = uD[i]; alb = C.rgb; rough = C.a; float mt = B.w;
    if (mt < .5){ metal = 0.; } else if (mt < 1.5){ metal = 1.; } else if (mt < 2.5){ metal = 1.; }
    else if (mt < 3.5){ metal = 0.; rough = min(rough, .15); } else { em = alb * (1.5 + 6. * uGlow * D.w); alb *= .2; }
    if (D.z > .5 && n.y > .9){ vec3 q = p - uA[i].xyz; vec2 uv = vec2(q.x / B.x, -q.z / B.z) * .5 + .5; float mk = textureLod(tTex, uv, clamp(log2(px * 300.), 0., 6.)).r;
      alb *= 1. - .55 * mk; rough += .25 * mk; }
    if (D.w > .5) em += uAccent * uGlow * .35 * smoothstep(.0, .6, 1. - abs(n.y)); }
  vec3 L1 = normalize(vec3(-.45, .75, .45)), L2 = normalize(vec3(.65, .3, -.7)), L3 = normalize(vec3(.9, .25, .4)), v = -rd;
  float a = ambOcc(p, n, .06 * uScale), sh = softShadow(p + n * .01 * uScale, L1, 9., 12. * uScale);
  vec3 col = lightUp(alb, rough, metal, n, v, L1, uKey * 2.4 * sh) + lightUp(alb, rough, metal, n, v, L2, vec3(1., .5, .2) * .5) + lightUp(alb, rough, metal, n, v, L3, vec3(.3, .5, 1.) * .3);
  col += alb * (1. - metal) * vec3(.03, .04, .06) * (.5 + .5 * n.y) * a;
  vec3 r = reflect(rd, n); float fr = pow(1. - max(dot(v, n), 0.), 5.); vec3 ev = env(r, rough) * a * mix(1., sh, .4);
  col += mix(ev * (.04 + .5 * fr) * (1. - rough) * (1. - rough) * .35, alb * ev * (1. - rough * .5), metal);
  return col * a + em; }
`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h));
    const TY = {box: 0, cyl: 1, sphere: 2, capsule: 3, torus: 4}, MT = {plastic: 0, metal: 1, gold: 2, ceramic: 3, glossy: 3, emissive: 4};
    const SF = {pcb: [0, '#0a1a10'], wood: [1, '#5a3a22'], slate: [2, '#2a2d31'], paper: [3, '#d8d2c4'], metal: [4, '#8d8f93'], glass: [5, '#0c0f14']};
    const A = [], B = [], C = [], R = [], D = []; const parts = (P.parts || []).slice(0, 12);
    parts.forEach((pt, i) => { const sc = P.scale || 1, sz = pt.size || [1, 1, 1], rep = pt.repeat || [1, 0, 1, 0];
      A.push(pt.pos[0] * sc, pt.pos[1] * sc, pt.pos[2] * sc, TY[pt.type] ?? 0); B.push(sz[0] * sc, (sz[1] || 0) * sc, (sz[2] || 0) * sc, MT[pt.mat] ?? 0);
      C.push(...c(pt.color || '#808080'), pt.rough ?? (pt.mat === 'metal' || pt.mat === 'gold' ? .3 : .5)); R.push(rep[0], rep[1] * sc, rep[2], rep[3] * sc);
      D.push((pt.round || 0) * sc, (pt.ring || 0) * sc, pt.print ? 1 : 0, i === P.heroPart ? 1 : 0); });
    while (A.length < 48) { A.push(0, 0, 0, 0); B.push(0, 0, 0, 0); C.push(0, 0, 0, 0); R.push(1, 0, 1, 0); D.push(0, 0, 0, 0); }
    const path = (P.path || []).slice(0, 6), PA = []; path.forEach(pt => PA.push(pt[0] * (P.scale || 1), pt[1] * (P.scale || 1), 0, 0)); while (PA.length < 24) PA.push(0, 0, 0, 0);
    const sf = SF[P.surface] || SF.pcb, bk = P.bokeh || [];
    const b1 = s.bt(1), dur1 = s.sc._beats[1] ? s.sc._beats[1].dur : 8;
    return {uA: A, uB: B, uC: C, uR: R, uD: D, uNP: parts.length, uPath: PA, uNPath: path.length, uScale: P.scale || 1,
      uPulse: b1 > 0 ? K.sat((b1 - 1) / Math.max(2, dur1 * .6)) : 0, uGlow: K.ease.io(K.sat((b1 - .5) / 2)),
      uSurf: [sf[0], ...c(P.surfaceColor || sf[1])], uAccent: c(P.accent || '#ffb347'), uKey: c(P.light),
      uBok1: c(bk[0] || '#28ff7a'), uBok2: c(bk[1] || '#3f7dff'), uBok3: c(bk[2] || '#ffb347')};
  },
  texture(ctx, P) {
    if (!P.printText) return;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1024, 1024); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    const lines = String(P.printText).split('\n');
    lines.forEach((l, i) => { ctx.font = (i === 0 ? '600 110px ' : '500 70px ') + '"IBM Plex Mono", monospace'; ctx.fillText(l, 150, 330 + i * 130 - (lines.length - 1) * 40); });
    ctx.beginPath(); ctx.moveTo(110, 860); ctx.lineTo(160, 830); ctx.lineTo(160, 890); ctx.fill();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x * 7 + y * 13 + x * y) % 3) ctx.fillRect(760 + x * 22, 760 + y * 22, 20, 20);
  },
  fog() { return [0, 0, 0, 0]; },
  camera(P, s, preset) {
    const K = Film.kit, S = P.scale || 1, h = P.hero.map(x => x * S), k = K.ease.io(K.sat(s.bt(1) / Math.max(3, (s.sc._beats[1] ? s.sc._beats[1].dur : 8) * .85)));
    const u = K.ease.io(K.sat(s.t / Math.max(1, (s.sc._beats[0] ? s.sc._beats[0].end - s.sc._start : 8))));
    let ro, ta;
    if (preset === 'top') { ro = [h[0] + K.mix(.5, -6, u) * S, K.mix(16, 5, u) * S, h[2] + K.mix(.5, 6, u) * S]; ta = h.slice(); }
    else if (preset === 'rack') { ro = [h[0] + K.mix(-12, -5.5, u) * S, K.mix(1.4, 1.9, u) * S, h[2] + K.mix(4, 2.2, u) * S]; ta = h.slice(); }
    else { const a = K.mix(2.5, 1.25, u), R = K.mix(14, 9, u) * S; ro = [h[0] + Math.cos(a) * R, h[1] + K.mix(6, 3, u) * S, h[2] + Math.sin(a) * R]; ta = h.slice(); }
    const close = P.close ? P.close.map(x => x * S) : [h[0] - 6.4 * S, h[1] + 3 * S, h[2] + 6.6 * S], closeTa = P.closeTarget ? P.closeTarget.map(x => x * S) : [h[0] - 2.9 * S, h[1] - .1 * S, h[2] + .2 * S];
    ro = ro.map((x, i) => K.mix(x, close[i], k)); ta = ta.map((x, i) => K.mix(x, closeTa[i], k));
    ro[0] += Math.sin(s.t * .3) * .1 * S; ro[1] += Math.sin(s.t * .23) * .07 * S;
    return {ro, ta, fov: 36, roll: Math.sin(s.t * .19) * .007, focus: K.v3.dist(ro, ta) * K.mix(.94, 1, k), aper: 55};
  },
});
