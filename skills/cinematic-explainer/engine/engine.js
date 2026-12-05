/* cinematic-explainer engine.
   One full-window film: ray-marched or 2D scenes, a HUD with a running counter, captions,
   an equation line, narration, synthesised sound, and presenter keys.
   Archetype files register scenes with Film.archetype(name, def); Film.boot() starts it.
   Headless mode (window.__FILM_HEADLESS = true before load) exposes window.__film for frame rendering. */
(() => {
'use strict';

/* ---------------- storyboard and look ---------------- */
const SB = JSON.parse(document.getElementById('storyboard').textContent);
const HEADLESS = !!window.__FILM_HEADLESS;
/* look.preset is resolved into look by build.mjs; captions: panel | subtitle | none, hud: panel | label | none */
const LOOK = Object.assign({bg:'#030405', text:'#eef1f6', dim:'#98a1b0', line:'#222730', accent:'#ffb347', accentText:'#ffc46b', captions:'panel', hud:'panel'}, SB.look || {});
const GRADE = Object.assign({exposure:1, bloom:.35, threshold:1, contrast:1.05, saturation:1.03, vignette:.3, grain:.035, ca:.0016, tint:[1,1,1]}, (SB.look && SB.look.grade) || {});
const ARCH = {}, OVER = {};
/* Film.overlay(name, draw): draw(L, o, x) paints one beat overlay `o` on the text layer; see engine/overlays/. */
const Film = window.Film = {archetype(name, def){ ARCH[name] = def; }, overlay(name, draw){ OVER[name] = draw; }, kit:{}};

/* ---------------- small maths ---------------- */
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const mix = (a, b, t) => a + (b - a) * t;
const ease = {
  lin: t => t,
  io: t => t * t * (3 - 2 * t),
  io5: t => t * t * t * (t * (t * 6 - 15) + 10),
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
};
const v3 = {
  sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
  add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]],
  scale: (a, k) => [a[0]*k, a[1]*k, a[2]*k],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; },
  dist: (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]),
};
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e9) / 1e9; }; }
function hexRGB(h) { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
function lin(c) { return c.map(x => x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); }

/* Centripetal-free uniform Catmull-Rom over keyframes of any width. */
function catmull(keys, u) {
  const n = keys.length - 1; if (n < 1) return keys[0].slice();
  const x = sat(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(n, i + 2)];
  const t2 = t * t, t3 = t2 * t;
  return b.map((_, k) => .5 * ((2 * b[k]) + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3));
}
/* A hand-held drone: spline through [eye xyz, target xyz, fov] keys, slow drift, bank into turns. */
function fly(keys, u, t, drift = .03) {
  const k = catmull(keys, u), k2 = catmull(keys, Math.min(1, u + .015));
  const ro = [k[0] + Math.sin(t * .31) * drift, k[1] + Math.sin(t * .23 + 1.7) * drift * .6, k[2] + Math.sin(t * .19 + .4) * drift];
  const ta = [k[3] + Math.sin(t * .17 + 2.1) * drift * .5, k[4] + Math.sin(t * .13) * drift * .4, k[5]];
  const f1 = v3.norm(v3.sub(k.slice(3, 6), k.slice(0, 3))), f2 = v3.norm(v3.sub(k2.slice(3, 6), k2.slice(0, 3)));
  const bank = Math.max(-.07, Math.min(.07, (f1[0] * f2[2] - f1[2] * f2[0]) * 3.5));
  return {ro, ta, fov: k[6] || 50, roll: Math.sin(t * .21) * .005 + bank};
}
function cameraBasis(v) {
  const f = v3.norm(v3.sub(v.ta, v.ro)), r = v3.norm(v3.cross(f, [0, 1, 0])), u = v3.cross(r, f);
  const c = Math.cos(v.roll || 0), s = Math.sin(v.roll || 0);
  const rr = [r[0]*c + u[0]*s, r[1]*c + u[1]*s, r[2]*c + u[2]*s], uu = [u[0]*c - r[0]*s, u[1]*c - r[1]*s, u[2]*c - r[2]*s];
  return {ro: v.ro, m: [...rr, ...uu, ...f], fov: 2 * Math.tan((v.fov || 50) * Math.PI / 360)};
}
Object.assign(Film.kit, {sat, mix, ease, v3, catmull, fly, seeded, hexRGB, lin});

/* ---------------- WebGL core ---------------- */
const canvas = document.getElementById('stage'), ui = document.getElementById('ui');
const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, depth: false, preserveDrawingBuffer: HEADLESS, powerPreference: 'high-performance'});
if (!gl) { fail('This film needs WebGL 2. Open it in a current Chrome, Edge, Safari or Firefox.'); return; }
let HDR = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
gl.getExtension('OES_texture_float_linear');

function fail(msg) { const d = document.createElement('div'); d.className = 'card'; d.textContent = msg; ui.append(d); }

function compile(type, src, label) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error('SHADER ERROR in ' + label + ':\n' + log + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
    throw new Error('shader ' + label + ': ' + log);
  }
  return s;
}
const VS = `#version 300 es
out vec2 vUv; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
function program(fs, label) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, VS, label + ' (vs)'));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs, label));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + label + ': ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = {loc: gl.getUniformLocation(p, a.name), type: a.type, size: a.size}; }
  return {p, u, label};
}
function setUniforms(P, vals) {
  let unit = 0;
  for (const k in vals) {
    const U = P.u[k]; if (!U) continue; const v = vals[k];
    if (U.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(U.loc, unit++); }
    else if (typeof v === 'number') gl.uniform1f(U.loc, v);
    else if (U.size > 1) {
      const f = v instanceof Float32Array ? v : new Float32Array(v.flat ? v.flat() : v);
      if (U.type === gl.FLOAT_VEC4) gl.uniform4fv(U.loc, f); else if (U.type === gl.FLOAT_VEC3) gl.uniform3fv(U.loc, f);
      else if (U.type === gl.FLOAT_VEC2) gl.uniform2fv(U.loc, f); else gl.uniform1fv(U.loc, f);
    }
    else if (v.length === 2) gl.uniform2f(U.loc, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(U.loc, v[0], v[1], v[2]);
    else if (v.length === 4) gl.uniform4f(U.loc, v[0], v[1], v[2], v[3]);
    else if (v.length === 9) gl.uniformMatrix3fv(U.loc, false, v);
  }
}
function texture(w, h, hdr) {
  const t = {tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0, hdr};
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  resizeTex(t, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  return t;
}
function resizeTex(t, w, h) {
  w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (t.w === w && t.h === h) return;
  t.w = w; t.h = h; gl.bindTexture(gl.TEXTURE_2D, t.tex);
  if (t.hdr && HDR) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
}
if (HDR) { const t = texture(4, 4, true); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) HDR = false; }
const VAO = gl.createVertexArray();
let W = 2, H = 2;
function pass(P, vals, out) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
  const w = out ? out.w : W, h = out ? out.h : H; gl.viewport(0, 0, w, h);
  gl.useProgram(P.p); setUniforms(P, vals);
  if (P.u.uRes) gl.uniform2f(P.u.uRes.loc, w, h);
  gl.bindVertexArray(VAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function canvasTexture() {
  const t = {tex: gl.createTexture()};
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function uploadCanvas(t, cv, mips) {
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
}

/* ---------------- shared GLSL ---------------- */
const HEAD = `#version 300 es
precision highp float; precision highp int;
in vec2 vUv; out vec4 o; uniform vec2 uRes; uniform float uTime;
float hash11(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float hash21(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
vec2 hash22(vec2 p){ float n = hash21(p); return vec2(n, hash21(p + n * 17.31)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.02 + 13.1; a *= .5; } return s; }
vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
const KIT = `
uniform vec3 uRo; uniform mat3 uCam; uniform float uFov, uFar, uFrame; uniform vec2 uJit; uniform vec4 uFog; uniform sampler2D tTex;
float gPx;
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdBox2(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float sdCylY(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float sdTorusY(vec3 p, float R, float r){ return length(vec2(length(p.xz) - R, p.y)) - r; }
vec2 opU(vec2 a, vec2 b){ return a.x < b.x ? a : b; }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
vec3 rayDir(){ vec2 q = (gl_FragCoord.xy + uJit - .5 * uRes) / uRes.y; return normalize(uCam * vec3(q * uFov, 1.)); }
vec2 map(vec3 p);
float march(vec3 ro, vec3 rd, float tmax, out float id){ float t = .01; id = 0.;
  for (int i = 0; i < 140; i++){ vec2 h = map(ro + rd * t); if (h.x < .0011 * t + .0003){ id = h.y; return t; } t += h.x * .9; if (t > tmax) break; }
  return tmax; }
float marchFast(vec3 ro, vec3 rd, float tmax, out float id){ float t = .02; id = 0.;
  for (int i = 0; i < 64; i++){ vec2 h = map(ro + rd * t); if (h.x < .003 * t + .001){ id = h.y; return t; } t += h.x; if (t > tmax) break; }
  return tmax; }
vec3 calcNormal(vec3 p, float e){ const vec2 k = vec2(1., -1.);
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x); }
float ambOcc(vec3 p, vec3 n, float sc){ float a = 0., w = 1.; for (int i = 1; i <= 4; i++){ float h = sc * float(i); a += (h - map(p + n * h).x) * w; w *= .6; } return clamp(1. - .9 * a / sc, 0., 1.); }
float softShadow(vec3 ro, vec3 rd, float k, float tmax){ float r = 1., t = .02;
  for (int i = 0; i < 40; i++){ float h = map(ro + rd * t).x; r = min(r, k * h / t); t += clamp(h, .01, tmax * .08); if (r < .004 || t > tmax) break; }
  return clamp(r, 0., 1.); }
/* simple energy-aware lighting: diffuse plus a normalised Blinn lobe */
vec3 lightUp(vec3 alb, float rough, float metal, vec3 n, vec3 v, vec3 l, vec3 lc){
  vec3 h = normalize(l + v); float nl = max(dot(n, l), 0.), nh = max(dot(n, h), 0.);
  float sp = exp2(mix(11., 1.5, rough)); float spec = pow(nh, sp) * (sp + 8.) / 25.;
  vec3 f0 = mix(vec3(.04), alb, metal); vec3 fr = f0 + (1. - f0) * pow(1. - max(dot(h, v), 0.), 5.);
  return lc * nl * (alb * (1. - metal) * (1. - fr) + fr * spec * (1. - rough * .7)); }
vec3 jitter3(){ vec2 f = gl_FragCoord.xy; return vec3(ign(f + uFrame * 5.588), ign(f.yx + uFrame * 3.17 + 11.), ign(f * 1.3 + uFrame * 7.31 + 5.)) - .5; }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t);
vec3 sky(vec3 rd);
`;
const MAIN3D = `
void main(){ gPx = uFov / uRes.y; vec3 ro = uRo, rd = rayDir(); float id; float t = march(ro, rd, uFar, id); vec3 col;
  if (id > 0.){ vec3 p = ro + rd * t; vec3 n = calcNormal(p, .0007 * t + .0004); col = shade(p, n, rd, id, t); }
  else { col = sky(rd); t = uFar * 4.; }
  float tf = min(t, uFar); col = mix(uFog.rgb, col, exp(-tf * uFog.a));
  o = vec4(col, t); }`;

const SRC = {
  acc: `uniform sampler2D tH, tC; uniform float uW; void main(){ vec4 c = textureLod(tC, vUv, 0.);
    if (any(isnan(c.rgb)) || any(isinf(c.rgb))) c.rgb = vec3(0.); c.rgb = clamp(c.rgb, 0., 64.);   /* one bad pixel must not bloom over the frame */
    o = mix(textureLod(tH, vUv, 0.), c, uW); }`,
  dof: `uniform sampler2D tA; uniform float uFocus, uAper, uMaxC, uFrame; uniform vec2 uPx;
    float coc(float z){ return clamp((1. - uFocus / max(z, 1e-3)) * uAper, -uMaxC, uMaxC); }
    void main(){ vec4 c0 = textureLod(tA, vUv, 0.); float r0 = abs(coc(c0.a)); vec3 acc = min(c0.rgb, vec3(24.)); float w = 1.;
      float rot = ign(gl_FragCoord.xy + uFrame * 2.9) * 6.2832;
      for (int i = 1; i < 36; i++){ float fi = float(i); float r = sqrt(fi / 36.) * uMaxC; float a = fi * 2.39996 + rot;
        vec4 s = textureLod(tA, vUv + vec2(cos(a), sin(a)) * r * uPx, 0.); float rs = abs(coc(s.a));
        if (s.a > c0.a) rs = min(rs, r0 * 1.2);
        float k = smoothstep(r - .8, r + .8, rs); acc += min(s.rgb, vec3(24.)) * k; w += k; }
      o = vec4(acc / w, c0.a); }`,
  comp: `uniform sampler2D tA; uniform float uScrim;
    void main(){ vec3 c = textureLod(tA, vUv, 0.).rgb;
      c *= 1. - uScrim * (.35 * smoothstep(.42, 0., vUv.y) + .25 * smoothstep(.72, 1., vUv.y) * smoothstep(.6, 0., vUv.x));
      o = vec4(c, 1.); }`,
  down: `uniform sampler2D tA; uniform vec2 uPx; uniform float uThr, uFirst;
    vec3 s(vec2 d){ vec3 c = min(max(textureLod(tA, vUv + d * uPx, 0.).rgb, 0.), vec3(32.));
      if (uFirst > .5){ float l = max(c.r, max(c.g, c.b)); c *= max(0., l - uThr) / max(l, 1e-4); } return c; }
    void main(){ o = vec4((s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * .25, 1.); }`,
  up: `uniform sampler2D tA, tB; uniform vec2 uPx;
    void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++){ vec2 d = vec2(i == 0 || i == 2 ? -1. : 1., i < 2 ? -1. : 1.); c += textureLod(tA, vUv + d * uPx, 0.).rgb; }
      o = vec4(textureLod(tB, vUv, 0.).rgb + c * .25, 1.); }`,
  post: `uniform sampler2D tA, tB, tT; uniform float uExp, uBloom, uCon, uSat, uVig, uGrain, uCA; uniform vec3 uTint;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){ vec2 d = vUv - .5; vec2 k = d * dot(d, d) * uCA * 4.;
      vec3 c = vec3(texture(tA, vUv - k).r, texture(tA, vUv).g, texture(tA, vUv + k).b);
      c += texture(tB, vUv).rgb * uBloom; c = aces(c * uExp); c = toSrgb(c);
      c = (c - .5) * uCon + .5; float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uSat) * uTint;
      c *= 1. - uVig * smoothstep(.25, 1.15, length(d * vec2(uRes.x / uRes.y, 1.)) * 1.1);
      vec4 t = texture(tT, vUv); c = c * (1. - t.a) + t.rgb; /* text is premultiplied sRGB, laid on after the grade */
      float g = hash21(gl_FragCoord.xy + fract(uTime * 7.13) * 419.); c += (g - .5) * uGrain * (1. - abs(l - .5));
      o = vec4(clamp(c, 0., 1.), 1.); }`,
  present: `uniform sampler2D tA; uniform float uBlack;
    void main(){ vec3 c = texture(tA, vUv).rgb * (1. - uBlack); float n = hash21(gl_FragCoord.xy + fract(uTime) * 53.) - hash21(gl_FragCoord.xy + 7.7 + fract(uTime) * 31.);
      o = vec4(c + n / 255., 1.); }`,
  /* transitions: tA outgoing, tB incoming, p 0..1 */
  t_fade: `uniform sampler2D tA, tB; uniform float p; void main(){ o = mix(texture(tA, vUv), texture(tB, vUv), smoothstep(0., 1., p)); }`,
  t_cut: `uniform sampler2D tA, tB; uniform float p; void main(){ o = p < .5 ? texture(tA, vUv) : texture(tB, vUv); }`,
  t_lid: `uniform sampler2D tA, tB; uniform float p;
    void main(){ float open = p < .5 ? 1. - p * 2. : p * 2. - 1.; open = open * open * (3. - 2. * open);
      float x = vUv.x * 2. - 1.; float half_ = open * (.56 - .14 * x * x);
      float soft = .006 + .05 * (1. - open); float m = smoothstep(half_ + soft, half_ - soft, abs(vUv.y - .5 - .02 * (1. - open)));
      vec3 c = (p < .5 ? texture(tA, vUv).rgb : texture(tB, vUv).rgb) * m * (.45 + .55 * open); o = vec4(c, 1.); }`,
  t_warp: `uniform sampler2D tA, tB; uniform float p;
    void main(){ vec2 d = vUv - .5; float e = p * p * (3. - 2. * p); vec3 a = vec3(0.), b = vec3(0.);
      for (int i = 0; i < 14; i++){ float f = float(i) / 13.; a += textureLod(tA, .5 + d / (1. + e * (1.6 + f * 2.2)), 0.).rgb; b += textureLod(tB, .5 + d * (1. + (1. - e) * (.8 + f * 1.4)), 0.).rgb; }
      o = vec4(mix(a, b, smoothstep(.3, .7, p)) / 14., 1.); }`,
};

/* ---------------- timeline ---------------- */
const TRDUR = {fade: 1.3, lid: 1.8, warp: 1.3, cut: .02};
const WPM = 150;
function speechSeconds(text) { return text ? text.trim().split(/\s+/).length / WPM * 60 : 0; }
function beatDur(b) { return Math.max(b.minDur || 5, (b.narrationDur || speechSeconds(b.narration)) + 1.2); }
const TL = (() => {
  let t = 0; const beats = [];
  SB.scenes.forEach((sc, i) => {
    const enter = i === 0 ? 'fade' : (sc.enter || 'fade');
    sc._enter = enter; sc._trDur = i === 0 ? 0 : (TRDUR[enter] || TRDUR.fade);
    sc._start = t; t += sc._trDur;
    sc._beats = sc.beats.map((b, j) => { const o = {scene: i, beat: j, id: sc.id, start: t, dur: beatDur(b), b}; t += o.dur; o.end = t; beats.push(o); return o; });
    sc._end = t;
  });
  return {beats, duration: t};
})();
function sceneAt(T) { let i = 0; for (let k = 0; k < SB.scenes.length; k++) if (SB.scenes[k]._start <= T) i = k; return i; }
function beatAt(T) { let r = TL.beats[0]; for (const b of TL.beats) if (b.start <= T) r = b; return r; }
function sceneState(i, T) {
  const sc = SB.scenes[i], dur = sc._end - sc._start, t = T - sc._start;
  const bt = j => (j < sc._beats.length ? T - sc._beats[j].start : -1e9);
  const bp = j => (j < sc._beats.length ? sat(bt(j) / sc._beats[j].dur) : 0);
  let beat = -1; sc._beats.forEach((b, j) => { if (b.start <= T) beat = j; });
  return {i, sc, T, t, dur, u: sat(t / dur), beat, bt, bp, n: sc._beats.length};
}

/* ---------------- counter ---------------- */
const CF = Object.assign({format: 'none', start: 0}, SB.counter || {});
function group3(s) { return s.replace(/(\d{3})(?=\d)/g, '$1 '); }
function fmtCounter(v) {
  const f = CF.format;
  if (f === 'clock') { const ns = Math.round(v * 1e9), whole = Math.floor(ns / 1e9), frac = String(ns % 1e9).padStart(9, '0'); return 'T + ' + whole + '.' + group3(frac) + ' s'; }
  if (f === 'duration') {
    const units = [[86400, 'days'], [3600, 'h'], [60, 'min'], [1, 's'], [1e-3, 'ms'], [1e-6, 'µs'], [1e-9, 'ns']];
    if (v <= 0) return '0 s'; for (const [k, u] of units) if (v >= k) return (v / k).toFixed(v / k < 10 ? 2 : v / k < 100 ? 1 : 0) + ' ' + u; return (v / 1e-9).toFixed(2) + ' ns';
  }
  if (f === 'year') return String(Math.round(v));
  if (f === 'number') { const d = CF.decimals || 0; return (CF.prefix || '') + v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d}) + (CF.suffix || ''); }
  return '';
}
function counterAt(T) {
  let cur = CF.start, text = null;
  for (const b of TL.beats) {
    if (b.start > T) break;
    text = b.b.counterText || null;
    const to = b.b.counterTo; if (to === undefined || to === null) continue;
    cur = T >= b.end ? to : mix(cur, to, ease.io(sat((T - b.start - .8) / Math.max(.5, b.dur - 2))));
  }
  return text !== null ? text : fmtCounter(cur);
}

/* ---------------- text layer (Canvas 2D, 1920x1080 design space) ---------------- */
const SANS = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
const SERIF = '"STIX Two Text", "Cambria Math", "Times New Roman", serif';
const FONTS = {light: s => `300 ${s}px ${SANS}`, sans: s => `400 ${s}px ${SANS}`, medium: s => `500 ${s}px ${SANS}`, mono: s => `500 ${s}px ${MONO}`, eq: s => `italic 400 ${s}px ${SERIF}`};
class TextLayer {
  constructor() { this.cv = document.createElement('canvas'); this.ctx = this.cv.getContext('2d'); this.t = canvasTexture(); }
  begin() {
    const cv = this.cv; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const k = Math.min(W / 1920, H / 1080); this.k = k; this.ox = (W - 1920 * k) / 2; this.oy = (H - 1080 * k) / 2;
    const c = this.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(k, 0, 0, k, this.ox, this.oy);
    c.textBaseline = 'alphabetic';
  }
  flush() { uploadCanvas(this.t, this.cv, false); }
  font(kind, size, track = 0) { const c = this.ctx; c.font = FONTS[kind](size); if ('letterSpacing' in c) c.letterSpacing = (track * size) + 'px'; }
  measure(str, kind, size, track = 0) { this.font(kind, size, track); return this.ctx.measureText(str).width; }
  wrap(str, kind, size, maxW) {
    const out = [];
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const w of para.split(' ')) { const tryL = line ? line + ' ' + w : w; if (line && this.measure(tryL, kind, size) > maxW) { out.push(line); line = w; } else line = tryL; }
      out.push(line);
    }
    return out;
  }
  panel(x, y, w, h, a) { if (a <= .001) return; const c = this.ctx; c.fillStyle = `rgba(3,4,6,${a})`; c.fillRect(x, y, w, h); }
  /* reveal: t = seconds since the element started; by word or line with a stagger; out = 0..1 fade out */
  put(str, x, y, o = {}) {
    const c = this.ctx, kind = o.kind || 'sans', size = o.size || 29, track = o.track || 0, color = o.color || LOOK.text;
    const t = o.t === undefined ? 99 : o.t, st = o.stagger === undefined ? .08 : o.stagger, dur = o.dur || .9, outA = 1 - (o.out || 0);
    this.font(kind, size, track); c.fillStyle = color; c.textAlign = 'left';
    const full = c.measureText(str).width; let x0 = o.align === 'center' ? x - full / 2 : o.align === 'right' ? x - full : x;
    const pieces = o.by === 'word' ? str.split(/(\s+)/) : [str];
    let cx = x0, idx = 0;
    for (const piece of pieces) {
      const w = c.measureText(piece).width;
      if (piece.trim()) {
        const a = ease.out(sat((t - idx * st) / dur)) * outA;
        if (a > .002) { c.globalAlpha = a; c.fillText(piece, cx, y + (1 - a) * (o.rise === undefined ? 10 : o.rise) * (outA < 1 ? 0 : 1)); }
        idx++;
      }
      cx += w;
    }
    c.globalAlpha = 1; return full;
  }
  /* equation with _{sub} and ^{sup} (single characters may skip braces) */
  equation(src, x, y, size, color, alpha) {
    if (alpha <= .002) return; const c = this.ctx; c.globalAlpha = alpha; c.fillStyle = color; c.textAlign = 'left';
    const toks = []; let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if ((ch === '_' || ch === '^') && i + 1 < src.length) {
        let body; if (src[i + 1] === '{') { const j = src.indexOf('}', i + 2); body = src.slice(i + 2, j < 0 ? src.length : j); i = j < 0 ? src.length : j + 1; } else { body = src[i + 1]; i += 2; }
        toks.push({s: body, mode: ch});
      } else { let j = i; while (j < src.length && src[j] !== '_' && src[j] !== '^') j++; toks.push({s: src.slice(i, j), mode: ''}); i = j; }
    }
    let cx = x;
    for (const tk of toks) {
      const sz = tk.mode ? size * .62 : size; this.font('eq', sz);
      const dy = tk.mode === '_' ? size * .2 : tk.mode === '^' ? -size * .4 : 0;
      c.fillText(tk.s, cx, y + dy); cx += c.measureText(tk.s).width + (tk.mode ? size * .04 : 0);
    }
    c.globalAlpha = 1;
  }
}

function drawHUD(L, s, show) {
  if (!show) return;
  const a = sat((s.t - s.sc._trDur * .6) / 1.2);
  if (a <= .002) return;
  const label = (s.sc.place || '').toUpperCase(), ctr = counterAt(s.T);
  if (LOOK.hud === 'none') return;
  if (LOOK.hud === 'label') {   // a bare tracked label top-left, the counter small beneath it
    L.put(label, 60, 76, {kind: 'mono', size: 19, track: .2, color: LOOK.text, t: 99, out: 1 - a});
    if (ctr) L.put(ctr, 60, 108, {kind: 'mono', size: 19, track: .08, color: LOOK.dim, t: 99, out: 1 - a});
    return;
  }
  const w = Math.max(L.measure(label, 'mono', 19, .16), L.measure(ctr, 'mono', 38)) + 72;
  L.ctx.globalAlpha = a; L.panel(60, 62, w, ctr ? 104 : 56, .42); L.ctx.globalAlpha = 1;
  L.put(label, 96, 100, {kind: 'mono', size: 19, track: .16, color: LOOK.dim, t: 99, out: 1 - a});
  if (ctr) L.put(ctr, 96, 146, {kind: 'mono', size: 38, color: LOOK.text, t: 99, out: 1 - a});
}
function drawCaption(L, s, j) {
  const bt = s.bt(j); if (bt < 0) return;
  const b = s.sc.beats[j], next = s.bt(j + 1), out = next > -1e8 ? sat(next / .5) : 0; if (out >= 1) return;
  const lines = L.wrap(b.caption || '', 'sans', 29, 1300), lh = 29 * 1.46, h = lines.length * lh;
  const y0 = 1080 - 96 - h + 29, eq = b.equation;
  let w = 0; for (const l of lines) w = Math.max(w, L.measure(l, 'sans', 29));
  const pa = ease.out(sat((bt - .5) / .8)) * (1 - out);
  L.panel(40, y0 - 29 - (eq ? 132 : 26), Math.max(w, eq ? 520 : 0) + 112, h + (eq ? 158 : 50), .74 * pa);
  if (eq) L.equation(eq, 96, y0 - 58, 72, LOOK.accentText, ease.out(sat((bt - .3) / 1.1)) * (1 - out));
  lines.forEach((l, k) => L.put(l, 96, y0 + k * lh, {kind: 'sans', size: 29, color: LOOK.text, t: bt - 1.1 - k * .35, by: 'word', stagger: .045, dur: .8, out}));
}
/* look.captions = 'subtitle': one centred line block at the bottom, no panel; the equation sits centred above it. */
function drawSubtitle(L, s, j) {
  const bt = s.bt(j); if (bt < 0) return;
  const b = s.sc.beats[j], next = s.bt(j + 1), out = next > -1e8 ? sat(next / .4) : 0; if (out >= 1) return;
  const lines = L.wrap(b.caption || '', 'sans', 30, 1400), lh = 30 * 1.4, y0 = 1080 - 70 - (lines.length - 1) * lh;
  if (b.equation) L.equation(b.equation, 960 - L.measure(b.equation.replace(/[_^{}]/g, ''), 'eq', 60) / 2, y0 - 70, 60, LOOK.accentText, ease.out(sat((bt - .3) / 1.1)) * (1 - out));
  lines.forEach((l, k) => L.put(l, 960, y0 + k * lh, {kind: 'sans', size: 30, color: LOOK.text, align: 'center', t: bt - .4 - k * .2, dur: .5, out, rise: 0}));
}
/* Beat overlays (callouts, stats, chips, cards...): each lives from its beat's start (+ delay) until the next beat,
   or to the end of the scene with keep: true. x.project([x,y,z]) maps a world point to the 1920x1080 stage. */
function drawOverlays(L, s, P, x) {
  for (let j = 0; j < s.n; j++) {
    const list = s.sc.beats[j].overlays; if (!list || s.bt(j) < 0) continue;
    const next = s.bt(j + 1);
    for (const o of list) {
      const f = OVER[o.type]; if (!f) continue;
      const out = o.keep || next < -1e8 ? sat((s.T - s.sc._end + .5) / .5) : sat(next / .4); if (out >= 1) continue;
      f(L, o, Object.assign({}, x, {t: s.bt(j) - (o.delay || 0), out}));
    }
  }
}

/* ---------------- printed matter in the world (one shared atlas canvas per scene, optional) ---------------- */
function sceneTexture(def, P) {
  if (!def.texture) return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
  const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024);
  def.texture(c, P, {LOOK, FONTS, SANS, MONO, SERIF});
  const t = canvasTexture(); uploadCanvas(t, cv, true); return t;
}

/* ---------------- sound: synthesised, works on any BaseAudioContext ---------------- */
const ROOMS = {
  silence: {nf: 200, nq: .5, ng: 0, df: 55, dg: 0},
  hum: {nf: 180, nq: .5, ng: .12, df: 50, dg: .05},
  server: {nf: 260, nq: .4, ng: .2, df: 58, dg: .045},
  machine: {nf: 900, nq: 1.1, ng: .06, df: 73, dg: .035},
  wind: {nf: 420, nq: .7, ng: .2, lfo: 160, df: 41, dg: .03},
  room: {nf: 300, nq: .4, ng: .04, df: 65, dg: .025},
  city: {nf: 240, nq: .35, ng: .16, lfo: 60, df: 46, dg: .04},
  space: {nf: 120, nq: .9, ng: .05, df: 36, dg: .06},
  water: {nf: 520, nq: .5, ng: .18, lfo: 240, df: 44, dg: .02},
  glass: {nf: 150, nq: .6, ng: .1, df: 55, dg: .06},
};
function Sound(ac, dest) {
  const rnd = seeded(7);
  const master = ac.createGain(); master.gain.value = .6;
  const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(dest);
  const rev = ac.createConvolver(), len = Math.floor(ac.sampleRate * 3), ib = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ib.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 3); }
  rev.buffer = ib; const rg = ac.createGain(); rg.gain.value = .4; rev.connect(rg); rg.connect(master);
  const noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); { const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = rnd() * 2 - 1; b = .97 * b + .03 * w; d[i] = w * .3 + b * 4; } }
  const ns = ac.createBufferSource(); ns.buffer = noise; ns.loop = true;
  const nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 200; nf.Q.value = .5;
  const ng = ac.createGain(); ng.gain.value = 0;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .11; lg.gain.value = 0; lfo.connect(lg); lg.connect(nf.frequency); lfo.start();
  ns.connect(nf); nf.connect(ng); ng.connect(master); ns.start();
  const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), dg = ac.createGain();
  o1.type = o2.type = 'sawtooth'; o1.frequency.value = 55; o2.frequency.value = 55.4; lp.type = 'lowpass'; lp.frequency.value = 150; dg.gain.value = 0;
  o1.connect(lp); o2.connect(lp); lp.connect(dg); dg.connect(master); dg.connect(rev); o1.start(); o2.start();
  const env = (g, t, pts) => { g.gain.setValueAtTime(.0001, t); for (const [dt, v] of pts) g.gain.linearRampToValueAtTime(Math.max(.0001, v), t + dt); };
  function tone(at, type, f0, f1, dur, gain, wet = 0) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), at + dur);
    env(g, at, [[.01, gain], [dur, .0001]]); o.connect(g); g.connect(master); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); }
    o.start(at); o.stop(at + dur + .05);
  }
  function hiss(at, type, f0, f1, dur, q, pts, wet = 0) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur); env(g, at, pts); s.connect(f); f.connect(g); g.connect(master);
    if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); } s.start(at, rnd() * 3); s.stop(at + dur + .05);
  }
  const CUES = {
    none() {},
    tick(t) { tone(t, 'sine', 1400, 950, .06, .07, .3); },
    whoosh(t) { hiss(t, 'bandpass', 200, 1600, 1.3, .8, [[.65, .2], [1.3, .0001]], .6); },
    lid(t) { hiss(t, 'lowpass', 800, 90, 1.1, .7, [[.3, .28], [1.1, .0001]], .5); tone(t, 'sine', 68, 33, 1.3, .45, .3); },
    bell(t) { tone(t, 'sine', 660, 657, 2.6, .09, .9); tone(t, 'sine', 990, 986, 1.8, .04, .9); },
    chime(t) { [880, 1320, 1760].forEach((f, i) => tone(t + i * .09, 'sine', f, f * .998, 1.6, .045, .9)); },
    pulse(t) { tone(t, 'sine', 2400, 2380, .35, .06, .9); tone(t + .12, 'sine', 3200, 3150, .3, .03, .9); },
    beam(t) { hiss(t, 'bandpass', 900, 5000, 2.1, 3, [[1.5, .11], [2.1, .0001]], .8); tone(t, 'sine', 880, 1760, 2.1, .03, .9); },
    fill(t) { for (let i = 0; i < 9; i++) tone(t + i * .5, 'sine', 900 + i * 70, 880 + i * 70, .12, .03, .6); tone(t + 5, 'sine', 1320, 1318, 2.2, .08, .9); },
    rise(t) { hiss(t, 'bandpass', 150, 2400, 3, 1.5, [[2.6, .14], [3, .0001]], .7); },
    sub(t) { tone(t, 'sine', 62, 30, 2, .65, .3); },
    thud(t) { tone(t, 'sine', 90, 40, .6, .6, .2); hiss(t, 'lowpass', 400, 80, .4, .5, [[.02, .2], [.4, .0001]]); },
  };
  return {
    room(name, at) { const a = typeof name === 'object' ? name : (ROOMS[name] || ROOMS.silence);
      nf.frequency.setTargetAtTime(a.nf, at, .6); nf.Q.setTargetAtTime(a.nq, at, .6); ng.gain.setTargetAtTime(a.ng, at, .7); lg.gain.setTargetAtTime(a.lfo || 0, at, .6);
      o1.frequency.setTargetAtTime(a.df, at, .8); o2.frequency.setTargetAtTime(a.df * 1.007, at, .8); dg.gain.setTargetAtTime(a.dg, at, .7); },
    cue(name, at) { const f = CUES[name]; if (f) try { f(at); } catch (e) {} },
    master,
  };
}
const CUE_NAMES = ['none', 'tick', 'whoosh', 'lid', 'bell', 'chime', 'pulse', 'beam', 'fill', 'rise', 'sub', 'thud'];
function beatCue(b, j) { return b.cue || (j === 0 ? 'none' : 'tick'); }
function transitionCue(enter) { return enter === 'lid' ? 'lid' : enter === 'cut' ? 'thud' : 'whoosh'; }
const live = {ac: null, snd: null, muted: false, unlock() {
  if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { this.ac = new AC(); this.snd = Sound(this.ac, this.ac.destination); } catch (e) { this.ac = null; }
}, room(n) { if (this.snd) this.snd.room(n, this.ac.currentTime); }, cue(n) { if (this.snd && !this.muted && this.ac.state === 'running') this.snd.cue(n, this.ac.currentTime); },
mute(m) { this.muted = m; if (this.snd) this.snd.master.gain.setTargetAtTime(m ? 0 : .6, this.ac.currentTime, .05); }};

/* Whole soundtrack offline, for the MP4 (narration is mixed in later by the render script). */
async function renderSoundtrack(sampleRate = 48000) {
  const OAC = window.OfflineAudioContext; const ac = new OAC(2, Math.ceil((TL.duration + 2) * sampleRate), sampleRate);
  const snd = Sound(ac, ac.destination);
  SB.scenes.forEach((sc, i) => {
    snd.room(sc.room || 'silence', Math.max(0, sc._start));
    if (i > 0) snd.cue(transitionCue(sc._enter), sc._start);
    sc._beats.forEach((b, j) => snd.cue(beatCue(sc.beats[j], j), b.start));
  });
  const buf = await ac.startRendering();
  const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) { out[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; out[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  const hdr = new DataView(new ArrayBuffer(44)), bytes = out.byteLength;
  const w = (o, s) => [...s].forEach((ch, k) => hdr.setUint8(o + k, ch.charCodeAt(0)));
  w(0, 'RIFF'); hdr.setUint32(4, 36 + bytes, true); w(8, 'WAVE'); w(12, 'fmt '); hdr.setUint32(16, 16, true); hdr.setUint16(20, 1, true); hdr.setUint16(22, 2, true);
  hdr.setUint32(24, sampleRate, true); hdr.setUint32(28, sampleRate * 4, true); hdr.setUint16(32, 4, true); hdr.setUint16(34, 16, true); w(36, 'data'); hdr.setUint32(40, bytes, true);
  const all = new Uint8Array(44 + bytes); all.set(new Uint8Array(hdr.buffer), 0); all.set(new Uint8Array(out.buffer), 44); return all;
}
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }

/* ---------------- narration: Claude TTS, then recorded files, then captions only ---------------- */
const Narrator = (() => {
  let tts = null, tried = false, on = SB.voice ? SB.voice.enabled !== false : true, el = null, speaking = false, token = 0, mode = 'captions';
  const hasFiles = TL.beats.some(b => b.b.audio);
  async function init() {
    if (tried) return; tried = true; mode = hasFiles ? 'file' : 'captions';   // play files at once; upgrade if Claude's voice answers
    try { if (window.claude && typeof window.claude.use === 'function') tts = await window.claude.use('tts'); } catch (e) { tts = null; }
    mode = tts ? 'claude' : hasFiles ? 'file' : 'captions';
  }
  function file(b, my) {
    if (!b.audio) { speaking = false; return; }
    el = new Audio(b.audio); el.onended = el.onerror = () => { if (my === token) speaking = false; };
    el.play().catch(() => { if (my === token) speaking = false; });
  }
  function say(beat) {
    stop(); if (!on) return; const b = beat.b; if (!b.narration) return;
    const my = ++token; speaking = true;
    if (tts && mode === 'claude') {
      tts.speak(b.narration, {voice: (SB.voice && SB.voice.tts) || 'buttery', rate: (SB.voice && SB.voice.rate) || 1})
        .then(() => { if (my === token) speaking = false; }, e => {
          if (my !== token) return;
          if (e && (e.code === 'not_granted' || e.code === 'unavailable')) { mode = hasFiles ? 'file' : 'captions'; file(b, my); } else speaking = false;
        });
      return;
    }
    if (mode === 'file') file(b, my); else speaking = false;
  }
  function stop() { token++; speaking = false; if (tts) try { tts.stop(); } catch (e) {} if (el) { el.pause(); el = null; } }
  return {init, say, stop, get speaking() { return speaking; }, get mode() { return on ? mode : 'off'; }, toggle() { on = !on; if (!on) stop(); return on; }};
})();

/* ---------------- render graph ---------------- */
const PR = {}, ARCHP = {}, SCENE_TEX = {};
let sceneT, dofT, compT, frameA, frameB, bloomD = [], bloomU = [], hist = [];
const layers = [];
const HAL = []; for (let i = 1; i <= 16; i++) { const h = (b, n) => { let f = 1, r = 0, k = n; while (k) { f /= b; r += f * (k % b); k = Math.floor(k / b); } return r; }; HAL.push([h(2, i) - .5, h(3, i) - .5]); }
let quality = 1, frameN = 0, renderScale = 1;
function setupTargets() {
  sceneT = texture(4, 4, true); dofT = texture(4, 4, true); compT = texture(4, 4, true); frameA = texture(4, 4, false); frameB = texture(4, 4, false);
  for (let i = 0; i < 5; i++) { bloomD.push(texture(4, 4, true)); bloomU.push(texture(4, 4, true)); }
  hist = [0, 1].map(() => ({a: texture(4, 4, true), b: texture(4, 4, true), owner: -1, n: 0}));
  layers.push(new TextLayer(), new TextLayer());
}
function resize(fixedW, fixedH) {
  let w, h;
  if (fixedW) { w = fixedW; h = fixedH; }
  else { const d = Math.min(window.devicePixelRatio || 1, 2); w = (canvas.clientWidth || innerWidth) * d; h = (canvas.clientHeight || innerHeight) * d;
    const k = Math.min(1, Math.sqrt(2560 * 1440 / (w * h))); w = Math.round(w * k); h = Math.round(h * k); }
  W = Math.max(2, w); H = Math.max(2, h); canvas.width = W; canvas.height = H;
  const q = (fixedW ? 1 : quality) * Math.min(1, Math.sqrt((fixedW ? 2.1e6 : 1.6e6) / (W * H))); renderScale = q;
  [sceneT, dofT].forEach(t => resizeTex(t, W * q, H * q)); hist.forEach(x => { resizeTex(x.a, W * q, H * q); resizeTex(x.b, W * q, H * q); x.owner = -1; });
  [compT, frameA, frameB].forEach(t => resizeTex(t, W, H));
  for (let i = 0; i < 5; i++) { const f = 1 / (2 << i); resizeTex(bloomD[i], W * f, H * f); resizeTex(bloomU[i], W * f, H * f); }
}
function paramsFor(sc) { const def = ARCH[sc.archetype]; return Object.assign({}, def.defaults || {}, sc.params || {}); }
function cameraFor(sc, def, P, s) {
  const cam = sc.camera;
  if (cam && typeof cam === 'object' && cam.keys) { const v = fly(cam.keys, ease.io(s.u), s.t, cam.drift === undefined ? .03 : cam.drift); v.focus = cam.focus; v.aper = cam.aper || 0; return v; }
  return def.camera(P, s, typeof cam === 'string' ? cam : (def.defaultCamera || 'default'));
}
function renderScene(i, T, slot, outT, accumW) {
  const sc = SB.scenes[i], def = ARCH[sc.archetype], P = sc._P, s = sceneState(i, T), L = layers[slot];
  const grade = Object.assign({}, GRADE, def.grade || {}, sc.grade || {});
  let src = sceneT, project = () => null;
  if (def.kind === '2d') {
    pass(ARCHP[sc.archetype], Object.assign({uTime: s.t}, def.uniforms ? def.uniforms(P, s) : {}), sceneT);
  } else {
    const v = cameraFor(sc, def, P, s), c = cameraBasis(v), fog = def.fog ? def.fog(P, s) : [0, 0, 0, 0];
    /* World point (or an archetype's named anchor) -> [x, y] on the 1920x1080 stage, or null when behind the camera. */
    project = at => {
      const p = typeof at === 'string' ? (def.anchor ? def.anchor(P, s, at) : null) : at; if (!p) return null;
      const d = v3.sub(p, c.ro), m = c.m, z = d[0] * m[6] + d[1] * m[7] + d[2] * m[8]; if (z <= 1e-4) return null;
      const qx = (d[0] * m[0] + d[1] * m[1] + d[2] * m[2]) / z / c.fov, qy = (d[0] * m[3] + d[1] * m[4] + d[2] * m[5]) / z / c.fov, L0 = layers[slot];
      return [(W / 2 + qx * H - L0.ox) / L0.k, (H / 2 - qy * H - L0.oy) / L0.k];
    };
    pass(ARCHP[sc.archetype], Object.assign({uTime: s.t, uRo: c.ro, uCam: c.m, uFov: c.fov, uFar: def.far || 80, uJit: HAL[frameN % 16], uFrame: frameN % 64, uFog: fog, tTex: SCENE_TEX[i] || compT}, def.uniforms ? def.uniforms(P, s) : {}), sceneT);
    const Hs = hist[slot]; const fresh = Hs.owner !== i; Hs.owner = i; Hs.n = fresh ? 1 : Hs.n + 1;
    pass(PR.acc, {tH: Hs.a, tC: sceneT, uW: fresh ? 1 : accumW === undefined ? .35 : accumW(Hs.n)}, Hs.b);
    const tmp = Hs.a; Hs.a = Hs.b; Hs.b = tmp; src = Hs.a;
    if (v.aper > 0 && HDR) { pass(PR.dof, {tA: src, uFocus: v.focus || 5, uAper: v.aper * src.h / 1080, uMaxC: Math.max(2, 18 * src.h / 1080), uPx: [1 / src.w, 1 / src.h], uFrame: frameN % 64}, dofT); src = dofT; }
  }
  L.begin();
  const show = def.hud !== false && sc.hud !== false;
  drawHUD(L, s, show);
  const X = {LOOK, ease, sat, mix, counterAt, project};
  if (def.draw) def.draw(L, P, s, X);
  drawOverlays(L, s, P, Object.assign({s, P}, X));
  if (def.captions !== false && LOOK.captions !== 'none') for (let j = 0; j < s.n; j++) (LOOK.captions === 'subtitle' ? drawSubtitle : drawCaption)(L, s, j);
  L.flush();
  pass(PR.comp, {tA: src, uScrim: def.scrim !== undefined ? def.scrim : def.kind === '2d' ? 0 : 1}, compT);
  if (grade.bloom > 0) {
    let x = compT; for (let k = 0; k < 5; k++) { pass(PR.down, {tA: x, uPx: [1 / x.w, 1 / x.h], uThr: grade.threshold, uFirst: k ? 0 : 1}, bloomD[k]); x = bloomD[k]; }
    let up = bloomD[4]; for (let k = 3; k >= 0; k--) { pass(PR.up, {tA: up, tB: bloomD[k], uPx: [1 / up.w, 1 / up.h]}, bloomU[k]); up = bloomU[k]; }
  }
  pass(PR.post, {tA: compT, tB: grade.bloom > 0 ? bloomU[0] : compT, uExp: grade.exposure, uBloom: grade.bloom > 0 ? grade.bloom * .3 : 0, uCon: grade.contrast, uSat: grade.saturation,
    uVig: grade.vignette, uGrain: grade.grain, uCA: grade.ca, uTint: grade.tint, uTime: T, tT: L.t}, outT);
}
function drawAt(T, accumW, black) {
  const i = sceneAt(T), sc = SB.scenes[i], inTr = i > 0 && T < sc._start + sc._trDur;
  if (inTr) {
    renderScene(i - 1, T, (i - 1) % 2, frameA, accumW); renderScene(i, T, i % 2, frameB, accumW);
    pass(PR['t_' + sc._enter] || PR.t_fade, {tA: frameA, tB: frameB, p: (T - sc._start) / sc._trDur}, compT);
    pass(PR.present, {tA: compT, uBlack: black, uTime: T}, null);
  } else {
    renderScene(i, T, i % 2, frameA, accumW);
    pass(PR.present, {tA: frameA, uBlack: black, uTime: T}, null);
  }
}

/* ---------------- playback (interactive) ---------------- */
const play = {T: 0, speed: 1, ff: null, auto: false, started: false, black: 0, blackT: 0, hold: 0, lastBeat: null, lastScene: -1, listeners: []};
function holdPoint(T) { const b = beatAt(T); return b.end; }
function emit() { play.listeners.forEach(f => f()); }
function seekBeat(k) {
  k = Math.max(0, Math.min(TL.beats.length - 1, k)); const b = TL.beats[k], sc = SB.scenes[b.scene];
  play.T = b.beat === 0 ? sc._start + sc._trDur + .001 : b.start + .001; play.ff = null; play.speed = 1; hist.forEach(h => h.owner = -1);
  play.lastBeat = null; emit();
}
function beatIndex(T) { return TL.beats.indexOf(beatAt(T)); }
const deck = {
  advance() {
    if (!play.started) return start();
    const k = beatIndex(play.T); if (k >= TL.beats.length - 1 && play.T >= TL.beats[k].end - .05) return;
    const next = TL.beats[k + 1]; const target = next ? (next.beat === 0 ? SB.scenes[next.scene]._start : next.start) : TL.duration;
    if (play.T >= holdPoint(play.T) - .05) { play.ff = null; play.speed = 1; play.T = Math.max(play.T, holdPoint(play.T) + .001); }
    else { play.ff = target + .001; play.speed = 4; }
    emit();
  },
  back() { const k = beatIndex(play.T), b = TL.beats[k]; seekBeat(play.T - b.start > 1.5 ? k : k - 1); },
  jump(id, beat = 0) { const k = TL.beats.findIndex(b => b.id === id && b.beat === beat); if (k >= 0) seekBeat(k); },
  info() { const b = beatAt(play.T); return {index: b.scene, id: b.id, beat: b.beat, beats: SB.scenes[b.scene].beats.length, narration: b.b.narration || '', title: SB.scenes[b.scene].title || b.id}; },
};
function start() {
  play.started = true; live.unlock(); Narrator.init().then(emit);
  const o = document.querySelector('.start'); if (o) o.remove(); play.T = 0; play.lastBeat = null;
  const m = /^#([\w-]+?)(?:-(\d+))?$/.exec(location.hash || ''); if (m) deck.jump(m[1], m[2] ? +m[2] - 1 : 0);
  emit();
}
function update(dt) {
  play.black += (play.blackT - play.black) * Math.min(1, dt * 8);
  if (!play.started) return;
  let T = play.T + dt * play.speed;
  if (play.ff !== null && T >= play.ff) { T = play.ff; play.ff = null; play.speed = 1; }
  if (play.ff === null) {
    const hp = holdPoint(play.T);
    if (play.T < hp && T >= hp) {
      const waitSpeech = Narrator.speaking && play.hold < 10;
      if (!play.auto || waitSpeech) { T = hp - .0005; if (play.auto) play.hold += dt; }
      else play.hold = 0;
    }
  }
  play.T = Math.min(T, TL.duration - .001);
  const b = beatAt(play.T), i = sceneAt(play.T);
  if (i !== play.lastScene) { if (play.lastScene >= 0 && i > play.lastScene) live.cue(transitionCue(SB.scenes[i]._enter)); live.room(SB.scenes[i].room || 'silence'); play.lastScene = i; }
  if (b !== play.lastBeat && play.T >= b.start) {
    if (play.speed <= 1.01) { live.cue(beatCue(b.b, b.beat)); Narrator.say(b); play.hold = 0; play.lastBeat = b; emit(); }
  }
  if (play.auto && play.T >= TL.duration - .01) play.auto = false;
}
const QS = [1, .82, .68, .56, .45]; let avgMs = 14, since = 0, good = 0;
function adapt(ms) {
  if (document.hidden || ms > 400) return; avgMs = avgMs * .92 + ms * .08; since += ms; good = ms < 19 ? good + ms : Math.max(0, good - ms * 10);
  const qi = QS.indexOf(quality);
  if (avgMs > 25 && since > 900 && qi < QS.length - 1) { quality = QS[qi + 1]; since = good = 0; avgMs = 15; resize(); }
  else if (qi > 0 && good > 7000 && since > 8000) { quality = QS[qi - 1]; since = good = 0; resize(); }
}
let last = 0;
function loop(now) { requestAnimationFrame(loop); const ms = now - last; last = now; adapt(ms); frameN++; update(Math.min(.05, Math.max(0, ms / 1000))); drawAt(play.T, undefined, play.started ? Math.max(play.black, sat(1 - play.T / 1.2)) : 1); }

/* ---------------- presenter chrome ---------------- */
function chrome() {
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  let notes = null, over = null, help = null, t0 = 0;
  const clk = () => { if (!t0) return '0:00'; const s = Math.floor((performance.now() - t0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const toast = (m, ms = 1600) => { const t = el('toast'); t.textContent = m; ui.append(t); setTimeout(() => t.style.opacity = 0, ms); setTimeout(() => t.remove(), ms + 600); };
  const refresh = () => {
    const i = deck.info();
    if (notes) { notes.querySelector('p').textContent = i.narration; notes.querySelector('.meta').textContent = clk() + '\n' + (i.index + 1) + ' / ' + SB.scenes.length + ' · ' + (i.beat + 1) + ' / ' + i.beats + '\nvoice: ' + Narrator.mode; }
    if (play.started) try { history.replaceState(null, '', '#' + i.id + (i.beat ? '-' + (i.beat + 1) : '')); } catch (e) {}
  };
  play.listeners.push(() => { if (play.started && !t0) t0 = performance.now(); refresh(); }); setInterval(refresh, 1000);
  const tNotes = () => { if (notes) { notes.remove(); notes = null; } else { notes = el('notes', '<p></p><div class="meta"></div>'); ui.append(notes); refresh(); } };
  const tOver = () => {
    if (over) { over.remove(); over = null; return; } over = el('over');
    SB.scenes.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<b></b><span></span>';
      b.querySelector('b').textContent = s.title || s.id; b.querySelector('span').textContent = String(i + 1).padStart(2, '0') + ' · ' + (s.place || '') + ' · ' + s.beats.length + ' steps';
      b.setAttribute('aria-current', deck.info().index === i); b.onclick = () => { tOver(); if (!play.started) start(); deck.jump(s.id, 0); }; over.append(b); });
    ui.append(over); const c = over.querySelector('[aria-current=true]'); if (c) c.focus();
  };
  const tHelp = () => { if (help) { help.remove(); help = null; return; }
    help = el('help', [['Next', '→  space  click'], ['Back', '←  right-click'], ['Play by itself', 'A'], ['Narration on or off', 'V'], ['Sound on or off', 'M'], ['Narration text', 'N'], ['All scenes', 'O'], ['Full screen', 'F'], ['Black screen', '.']]
      .map(([a, b]) => '<b>' + a + '</b><span>' + b + '</span>').join('')); ui.append(help); };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key;
    if (over && k !== 'Escape' && k !== 'o' && k !== 'O') return;
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); if (!e.repeat) deck.advance(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); if (!e.repeat && play.started) deck.back(); }
    else if (k === 'Home') { if (play.started) seekBeat(0); } else if (k === 'End') { if (play.started) seekBeat(TL.beats.length - 1); }
    else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } }
    else if (k === 'a' || k === 'A') { if (!play.started) start(); play.auto = !play.auto; toast(play.auto ? 'Playing by itself' : 'Manual'); }
    else if (k === 'v' || k === 'V') { toast(Narrator.toggle() ? 'Narration on' : 'Narration off'); }
    else if (k === 'm' || k === 'M') { live.unlock(); live.mute(!live.muted); toast(live.muted ? 'Sound off' : 'Sound on'); }
    else if (k === 'n' || k === 'N') tNotes(); else if (k === 'o' || k === 'O') tOver(); else if (k === '?' || k === 'h' || k === 'H') tHelp();
    else if (k === '.' || k === 'b' || k === 'B') play.blackT = play.blackT ? 0 : 1;
    else if (k === 'Escape') { if (over) tOver(); if (help) tHelp(); }
  });
  let sx = 0, sy = 0, st = 0;
  canvas.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; st = performance.now(); live.unlock(); });
  canvas.addEventListener('pointerup', e => { const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) deck.advance(); else if (play.started) deck.back(); return; }
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && performance.now() - st < 600 && e.button !== 2) deck.advance(); });
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (play.started) deck.back(); });
  let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2400); }; addEventListener('pointermove', wake); wake();
  addEventListener('hashchange', () => { const m = /^#([\w-]+?)(?:-(\d+))?$/.exec(location.hash); if (!m || !play.started) return; const i = deck.info(), b = m[2] ? +m[2] - 1 : 0; if (m[1] !== i.id || b !== i.beat) deck.jump(m[1], b); });
  const startCard = el('start', '<h1></h1><p></p><button type="button">Start</button><small>→ or click to advance · A plays by itself · ? shows the keys</small>');
  startCard.querySelector('h1').textContent = SB.title || ''; startCard.querySelector('p').textContent = SB.subtitle || '';
  startCard.onclick = e => { e.stopPropagation(); live.unlock(); start(); };
  ui.append(startCard);
}

/* ---------------- boot ---------------- */
Film.boot = async function boot() {
  let bar = null;
  const tick = async f => { if (bar) { bar.querySelector('i').style.width = Math.round(f * 100) + '%'; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); } };
  try {
    if (!HEADLESS) { bar = document.createElement('div'); bar.className = 'load'; bar.innerHTML = '<p>Building the film</p><div><i></i></div>'; ui.append(bar); await tick(.02); }
    const missing = SB.scenes.filter(s => !ARCH[s.archetype]).map(s => s.archetype);
    if (missing.length) throw new Error('unknown archetype: ' + missing.join(', '));
    const want = [['300 40px "IBM Plex Sans"', 'A'], ['400 40px "IBM Plex Sans"', 'A'], ['500 40px "IBM Plex Mono"', 'A·−≈'], ['italic 400 40px "STIX Two Text"', 'σγ√≈·−']];
    try { await Promise.race([Promise.all(want.map(([f, t]) => document.fonts.load(f, t))), new Promise(r => setTimeout(r, HEADLESS ? 6000 : 3500))]); } catch (e) {}
    setupTargets();
    const names = Object.keys(SRC); for (const n of names) PR[n] = program(HEAD + SRC[n], n);
    const used = [...new Set(SB.scenes.map(s => s.archetype))];
    for (let k = 0; k < used.length; k++) { const def = ARCH[used[k]];
      ARCHP[used[k]] = def.kind === '2d' ? program(HEAD + def.glsl, used[k]) : program(HEAD + KIT + def.glsl + MAIN3D, used[k]);
      await tick(.05 + .55 * (k + 1) / used.length); }
    SB.scenes.forEach((sc, i) => { sc._P = paramsFor(sc); const t = sceneTexture(ARCH[sc.archetype], sc._P); if (t) SCENE_TEX[i] = t; });
    if (HEADLESS) { resize(window.__FILM_W || 1920, window.__FILM_H || 1080); }
    else { resize(); addEventListener('resize', () => resize()); for (let i = 0; i < SB.scenes.length; i++) { drawAt(SB.scenes[i]._start + SB.scenes[i]._trDur + .5, undefined, 0); gl.finish(); await tick(.6 + .4 * (i + 1) / SB.scenes.length); } }
    hist.forEach(x => x.owner = -1);
    if (bar) bar.remove();
    if (!HEADLESS) { chrome(); last = performance.now(); requestAnimationFrame(loop); }
    window.__film = {
      ready: true, duration: TL.duration, title: SB.title,
      beats: TL.beats.map(b => ({id: b.id, scene: b.scene, beat: b.beat, start: b.start, dur: b.dur, audio: b.b.audio || null, narration: b.b.narration || ''})),
      scenes: SB.scenes.map(s => ({id: s.id, start: s._start, end: s._end, enter: s._enter, archetype: s.archetype})),
      /* Render time T with n jittered subframes accumulated (anti-aliasing for stills and video). */
      renderAt(T, n = 6) { hist.forEach(h => h.owner = -1); for (let k = 0; k < n; k++) { frameN++; drawAt(T, m => 1 / m, sat(1 - T / 1.2) * (window.__FILM_FADE_IN === false ? 0 : 1)); } gl.finish(); return true; },
      frame(type = 'image/jpeg', q = .94) { return canvas.toDataURL(type, q); },
      async soundtrack() { this._wav = await renderSoundtrack(); return this._wav.length; },
      soundtrackChunk(i, size = 4 << 20) { return b64(this._wav.subarray(i * size, (i + 1) * size)); },
      errors: window.__filmErrors || [],
      get narration() { return Narrator.mode; },   // claude | file | captions | off
    };
  } catch (e) {
    console.error(e); (window.__filmErrors = window.__filmErrors || []).push(String(e.message || e));
    if (bar) bar.remove(); fail('This film could not start on this device: ' + (e.message || e));
    window.__film = {ready: false, error: String(e.message || e)};
  }
};
})();
