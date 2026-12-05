/* diorama: clean objects floating on a warm dark void, shot like a product render. Objects are built from parts
   (box, cyl, sphere, capsule, torus), change per beat (move, turn, grow in, hide, glow), and glowing dots can run along
   paths between them. The camera can move to a different object on each beat. Use beat overlays (callout, label, stat...)
   to name things: an overlay's `at` can be an object id ("chip") or a part ("chip.2").
   objects: [{id, parts | prop, pos, rot (degrees about Y), scale, show, glow, beat: {"2": {pos, rot, scale, show, glow}}}]
   part:    {type, pos, size, mat: plastic|metal|glossy|emissive, color, rough, round, rot, repeat: [nx, stepX, nz, stepZ], lit}
   flows:   [{path: [[x,y,z], ...], color, count, speed, size, beats: [2, 3]}]
   view:    {target: [x,y,z] | object id, dist, yaw, pitch, fov};  shots: {"2": {target, dist, yaw, pitch, fov}} per beat
   At most 24 parts and 16 flow dots in a scene. Units are free; objects about 1 to 4 across work with the default view. */
(() => {
const K = Film.kit, RAD = Math.PI / 180;
const TY = {box: 0, cyl: 1, sphere: 2, capsule: 3, torus: 4}, MT = {plastic: 0, metal: 1, glossy: 3, emissive: 4};

/* Per-beat state: start from base, and on each beat with an override ease toward it over `dur` seconds. */
function steps(base, map, s, dur) {
  let st = Object.assign({}, base); if (!map) return st;
  for (let j = 0; j < s.n; j++) {
    const ov = map[j + 1], bt = s.bt(j); if (!ov || bt < 0) continue;
    const k = K.ease.io(K.sat(bt / dur)), nx = Object.assign({}, st);
    for (const key in ov) {
      let a = st[key], b = ov[key];
      if (typeof b === 'boolean') { b = +b; a = +a; }
      if (Array.isArray(b)) nx[key] = b.map((v, i) => K.mix(Array.isArray(a) ? a[i] : v, v, k));
      else if (typeof b === 'number') nx[key] = K.mix(typeof a === 'number' ? a : b, b, k);
      else nx[key] = b;
    }
    st = nx;
  }
  return st;
}
function objState(ob, s) {
  return steps({pos: ob.pos || [0, 0, 0], rot: ob.rot || 0, scale: ob.scale ?? 1, show: ob.show === false ? 0 : 1, glow: ob.glow || 0}, ob.beat, s, 1.2);
}
function place(st, lp) {   // object-local point -> world
  const a = st.rot * RAD, c = Math.cos(a), sn = Math.sin(a), x = lp[0] * st.scale, z = lp[2] * st.scale;
  return [st.pos[0] + c * x - sn * z, st.pos[1] + lp[1] * st.scale, st.pos[2] + sn * x + c * z];
}
function anchor(P, s, name) {
  const [id, idx] = String(name).split('.'), ob = (P.objects || []).find(o => o.id === id); if (!ob) return null;
  const st = objState(ob, s), parts = ob.parts || [];
  if (idx !== undefined) { const pt = parts[+idx]; if (!pt) return null; const p = pt.pos || [0, 0, 0], sz = pt.size || [.5, .5, .5]; return place(st, [p[0], p[1] + sz[1], p[2]]); }
  const top = parts.reduce((m, pt) => Math.max(m, (pt.pos || [0, 0, 0])[1] + (pt.size || [.5, .5, .5])[1]), 0);
  return place(st, [0, top, 0]);
}

Film.archetype('diorama', {
  kind: '3d', far: 90, defaultCamera: 'orbit',
  defaults: {
    objects: [{id: 'block', parts: [
      {type: 'box', pos: [0, 0, 0], size: [2, .12, 1.4], mat: 'plastic', color: '#2b2b2e', round: .05},
      {type: 'box', pos: [-.4, .2, 0], size: [.9, .08, .9], mat: 'glossy', color: '#1c1c1f', round: .02},
      {type: 'box', pos: [.95, .17, 0], size: [.03, .02, .5], mat: 'metal', color: '#ff9a52', repeat: [1, 0, 6, .2], lit: true},
      {type: 'box', pos: [1.45, .18, 0], size: [.35, .06, .55], mat: 'plastic', color: '#151517', round: .02}]}],
    flows: [], shots: {}, view: {target: [0, 0, 0], dist: 8, yaw: -30, pitch: 34, fov: 34},
    spin: 1.2, aper: 3, background: '#3a1a0a', dust: 1, light: '#fff1e2', rim: '#ff7a3d',
  },
  grade: {bloom: .5, threshold: 1, vignette: .38, grain: .03, ca: .001, contrast: 1.04},
  glsl: `
uniform vec4 uA[24], uB[24], uC[24], uR[24], uD[24];   // pos+type, size+mat, colour+rough, repeat, round/rotY/glow/visible
uniform vec4 uF[16]; uniform vec3 uFC[16];             // flow dots: pos+radius, colour
uniform float uNP, uND, uDust; uniform vec3 uBg, uKey, uRim;
float partD(vec3 p, int i){
  vec4 A = uA[i], B = uB[i], R = uR[i], D = uD[i]; vec3 q = p - A.xyz;
  float c = cos(D.y), s = sin(D.y); q.xz = vec2(c * q.x + s * q.z, -s * q.x + c * q.z);
  if (R.x > 1.){ float o = (R.x - 1.) * .5; q.x += o * R.y; q.x -= R.y * clamp(floor(q.x / R.y + .5), 0., R.x - 1.); }
  if (R.z > 1.){ float o = (R.z - 1.) * .5; q.z += o * R.w; q.z -= R.w * clamp(floor(q.z / R.w + .5), 0., R.z - 1.); }
  float ty = A.w;
  if (ty < .5) return sdBox(q, max(B.xyz - D.x, vec3(.0005))) - D.x;
  if (ty < 1.5) return sdCylY(q, B.x - D.x, B.y - D.x) - D.x;
  if (ty < 2.5) return length(q) - B.x;
  if (ty < 3.5) return sdCapsule(q, vec3(-B.y, 0., 0.), vec3(B.y, 0., 0.), B.x);
  return sdTorusY(q, B.x, B.y); }
vec2 map(vec3 p){
  vec2 r = vec2(1e3, 0.);
  for (int i = 0; i < 24; i++){ if (float(i) >= uNP) break; if (uD[i].w < .01) continue; r = opU(r, vec2(partD(p, i), 10. + float(i))); }
  for (int k = 0; k < 16; k++){ if (float(k) >= uND) break; if (uF[k].w < .001) continue; r = opU(r, vec2(length(p - uF[k].xyz) - uF[k].w, 50. + float(k))); }
  return r; }
vec3 sky(vec3 rd){
  float g = smoothstep(.55, 1., dot(rd, uCam[2]));
  vec3 col = vec3(.004, .003, .0025) + uBg * (.05 + .55 * g * g);
  vec2 a = vec2(atan(rd.z, rd.x), asin(clamp(rd.y, -1., 1.))) * 55.; vec2 ci = floor(a), f = fract(a) - .5;
  col += uRim * uDust * step(.988, hash21(ci)) * smoothstep(.16, 0., length(f)) * (.3 + .7 * hash21(ci + 7.)) * .6;
  return col; }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  if (id > 49.5){ int k = int(id - 50. + .5); return uFC[k] * 7.; }
  int i = int(id - 10. + .5); vec4 B = uB[i], C = uC[i], D = uD[i];
  vec3 alb = C.rgb, em = vec3(0.); float rough = C.a, metal = 0., mt = B.w;
  if (mt > .5 && mt < 1.5) metal = 1.; else if (mt > 2.5 && mt < 3.5) rough = min(rough, .18); else if (mt > 3.5){ em = alb * 2.5; alb *= .15; }
  em += alb * D.z * 3.;
  vec3 v = -rd, L1 = normalize(vec3(-.5, .8, .35)), L2 = normalize(vec3(.6, .25, -.75)), L3 = normalize(vec3(.2, -.3, .9));
  float a = ambOcc(p, n, .08), sh = softShadow(p + n * .01, L1, 10., 12.);
  vec3 col = lightUp(alb, rough, metal, n, v, L1, uKey * 2.2 * sh) + lightUp(alb, rough, metal, n, v, L2, uRim * 1.3) + lightUp(alb, rough, metal, n, v, L3, vec3(.25, .3, .4) * .35);
  col += alb * (1. - metal) * uBg * .5 * (.5 + .5 * n.y) * a;
  float fr = pow(1. - max(dot(v, n), 0.), 5.); col += uRim * fr * .2 * (1. - rough);
  col += mix(vec3(.04), alb, metal) * sky(reflect(rd, n)) * (1. - rough) * 2.;
  return col * a + em; }
`,
  anchor,
  uniforms(P, s) {
    const c = h => K.lin(K.hexRGB(h)), A = [], B = [], C = [], R = [], D = [];
    for (const ob of P.objects || []) {
      const st = objState(ob, s), vis = K.ease.out(K.sat(st.show)), parts = ob.parts || [], anyLit = parts.some(p => p.lit);
      for (const pt of parts) {
        if (A.length >= 96) break;
        const sz = pt.size || [.5, .5, .5], rep = pt.repeat || [1, 0, 1, 0], S = st.scale * Math.max(.001, vis), w = place(st, pt.pos || [0, 0, 0]);
        A.push(w[0], w[1], w[2], TY[pt.type] ?? 0); B.push(sz[0] * S, (sz[1] || 0) * S, (sz[2] || 0) * S, MT[pt.mat] ?? 0);
        C.push(...c(pt.color || '#808080'), pt.rough ?? (pt.mat === 'metal' ? .3 : .45)); R.push(rep[0], rep[1] * st.scale, rep[2], rep[3] * st.scale);
        D.push((pt.round || 0) * S, (st.rot + (pt.rot || 0)) * RAD, (!anyLit || pt.lit ? st.glow : 0) + (pt.glow || 0), vis);
      }
    }
    const np = A.length / 4; while (A.length < 96) { A.push(0, 0, 0, 0); B.push(0, 0, 0, 0); C.push(0, 0, 0, 0); R.push(1, 0, 1, 0); D.push(0, 0, 0, 0); }
    const F = [], FC = [];
    for (const f of P.flows || []) {
      const on = !f.beats || f.beats.includes(s.beat + 1), path = f.path || [], n = Math.min(f.count || 3, 16 - F.length / 4);
      if (path.length < 2) continue;
      const seg = path.slice(1).map((p, i) => K.v3.dist(path[i], p)), tot = seg.reduce((a, b) => a + b, 0) || 1;
      for (let k = 0; k < n; k++) {
        let d = ((s.t * (f.speed || .35) + k / n) % 1) * tot, i = 0; while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
        const u = d / (seg[i] || 1), p = path[i].map((v, j) => K.mix(v, path[i + 1][j], u));
        F.push(p[0], p[1], p[2], on ? (f.size || .06) : 0); FC.push(...c(f.color || P.rim));
      }
    }
    const nd = F.length / 4; while (F.length < 64) { F.push(0, 0, 0, 0); FC.push(0, 0, 0); }
    return {uA: A, uB: B, uC: C, uR: R, uD: D, uNP: np, uF: F, uFC: FC, uND: nd,
      uBg: c(P.background), uKey: c(P.light), uRim: c(P.rim), uDust: P.dust ? 1 : 0};
  },
  fog() { return [0, 0, 0, 0]; },
  camera(P, s, preset) {
    const at = t => (typeof t === 'string' ? anchor(P, s, t) : t);
    const base = Object.assign({target: [0, 0, 0], dist: 8, yaw: -30, pitch: 34, fov: 34}, P.view || {}); base.target = at(base.target) || [0, 0, 0];
    const shots = {}; for (const k in P.shots || {}) { const o = Object.assign({}, P.shots[k]); if (o.target !== undefined) o.target = at(o.target) || base.target; shots[k] = o; }
    const v = steps(base, shots, s, 1.6);
    const spin = preset === 'static' ? 0 : P.spin, push = preset === 'push' ? K.mix(1, .8, K.ease.io(s.u)) : 1;
    const yaw = (v.yaw + spin * s.t) * RAD, pitch = v.pitch * RAD, d = v.dist * push;
    const ro = [v.target[0] + d * Math.cos(pitch) * Math.sin(yaw), v.target[1] + d * Math.sin(pitch), v.target[2] + d * Math.cos(pitch) * Math.cos(yaw)];
    return {ro, ta: v.target, fov: v.fov, roll: Math.sin(s.t * .19) * .004, focus: d, aper: P.aper};
  },
});
})();
