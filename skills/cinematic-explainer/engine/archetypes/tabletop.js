/* tabletop: the "you" scene. A phone, laptop or printed letter on a table in morning light, with a mug.
   The screen is drawn from `screen` (beat 1) and `screen2` (beat 2, optional), so a number can change between beats.
   screen kinds: app {app, title, value, delta, sub, rows: [[label, value]], button}, message {messages: [{from: 'me'|'them', text}]},
   text {lines: []}. Invented apps only: never draw a real brand. Units: centimetres. */
Film.archetype('tabletop', {
  kind: '3d', far: 120, defaultCamera: 'pullback',
  defaults: {device: 'phone', table: '#6b4a30', mug: true, notebook: true, light: '#ffe2c0',
    screen: {kind: 'app', app: 'Ledger', title: 'Portfolio', value: '$12,480.20', delta: '+0.02', sub: 'Today', rows: [['Cash', '$1,200.00'], ['Index fund', '$11,280.20']], button: 'Buy'},
    screen2: null, accent: null},
  glsl: `
uniform vec4 uDev;    // device 0 phone, 1 laptop, 2 letter; mug; notebook; screen state 0..1
uniform vec3 uTable, uKeyC, uAccent;
const vec3 LP = vec3(34., 30., 14.);
vec3 lidP(vec3 p){ vec3 q = p - vec3(0., 1.6, -10.5); float a = 1.83;   /* lid opens up and slightly back from the hinge */ float c = cos(a), s = sin(a); return vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z); }
vec2 map(vec3 p){
  vec2 r = vec2(sdBox(p + vec3(0., 2., 0.), vec3(90., 2., 60.)), 1.);
  if (uDev.x < .5) r = opU(r, vec2(sdBox(p - vec3(0., .4, 0.), vec3(3.6, .4, 7.3) - .55) - .55, 2.));
  else if (uDev.x < 1.5){ r = opU(r, vec2(sdBox(p - vec3(0., .8, 0.), vec3(15., .75, 10.5) - .3) - .3, 2.));
    vec3 q = lidP(p); r = opU(r, vec2(sdBox(q - vec3(0., .4, 10.), vec3(15., .4, 10.) - .3) - .3, 4.)); }
  else r = opU(r, vec2(sdBox(p - vec3(0., .05, 0.), vec3(10.5, .05, 14.8)), 3.));
  if (uDev.y > .5){ vec3 m = p - vec3(19., 0., -9.); float cup = max(sdCylY(m - vec3(0., 4.8, 0.), 4., 4.8) - .2, -sdCylY(m - vec3(0., 5.6, 0.), 3.6, 4.6));
    cup = min(cup, sdTorusY((m - vec3(4.6, 5., 0.)).xzy, 1.8, .45)); r = opU(r, vec2(cup, 5.)); }
  if (uDev.z > .5) r = opU(r, vec2(sdBox(p - vec3(-21., .7, 6.), vec3(10.5, .7, 14.)) - .1, 6.));
  return r; }
vec3 screenTex(vec2 uv){ vec3 a = textureLod(tTex, vec2(uv.x * .5, uv.y), 0.).rgb, b = textureLod(tTex, vec2(.5 + uv.x * .5, uv.y), 0.).rgb; return toLin(mix(a, b, uDev.w)); }
vec3 shade(vec3 p, vec3 n, vec3 rd, float id, float t){
  vec3 alb = vec3(.5), em = vec3(0.); float rough = .5, metal = 0., px = t * gPx;
  if (id < 1.5){ vec2 q = p.xz; float g = fbm(vec2(q.x * .03, q.y * .6)) + .25 * sin(q.y * 1.4 + fbm(q * .05) * 8.);
    alb = uTable * (.65 + .5 * g); rough = .45 - .15 * g; float plank = smoothstep(.05, 0., abs(fract(q.y / 18.) - .5) - .495); alb *= 1. - .5 * plank; }
  else if (id < 2.5){ alb = vec3(.02); rough = .25; metal = .3;
    bool top = n.y > .9;
    if (uDev.x < .5 && top && abs(p.x) < 3.3 && abs(p.z) < 7.) { em = screenTex(vec2(p.x / 3.3 * .5 + .5, .5 - p.z / 7. * .5)) * 1.1; alb = vec3(.01); rough = .05; }
    if (uDev.x > .5 && top){ alb = vec3(.62, .63, .66); metal = 1.; rough = .5; } }
  else if (id < 3.5){ alb = vec3(.86, .84, .8); rough = .9;
    if (n.y > .9){ vec3 tx = screenTex(vec2(p.x / 10. * .5 + .5, .5 - p.z / 14. * .5)); alb = mix(alb, vec3(.08), 1. - tx.r); } }
  else if (id < 4.5){ vec3 q = lidP(p); alb = vec3(.62, .63, .66); metal = 1.; rough = .5;
    if (q.y < .05 && abs(q.x) < 13.8 && abs(q.z - 10.) < 9.) { em = screenTex(vec2(q.x / 13.8 * .5 + .5, (q.z - 1.) / 18.)) * 1.1; alb = vec3(.01); metal = 0.; rough = .05; } }
  else if (id < 5.5){ alb = vec3(.85, .84, .8); rough = .2; }
  else { alb = vec3(.18, .22, .3); rough = .8; }
  vec3 L = normalize(LP), v = -rd; float sh = softShadow(p + n * .05, L, 10., 60.), a = ambOcc(p, n, .8);
  vec3 col = lightUp(alb, rough, metal, n, v, L, uKeyC * 2.6 * sh) + alb * (1. - metal) * vec3(.08, .1, .14) * (.5 + .5 * n.y) * a;
  col += lightUp(alb, rough, metal, n, v, normalize(vec3(-.6, .4, -.5)), vec3(.25, .3, .4) * .4) * a;
  float fr = pow(1. - max(dot(n, v), 0.), 5.); col += (vec3(.6, .65, .7) * smoothstep(.2, .9, reflect(rd, n).y)) * fr * (1. - rough) * .3;
  return col * a + em; }
vec3 sky(vec3 rd){ return vec3(.02, .02, .025); }
`,
  uniforms(P, s) {
    const K = Film.kit, c = h => K.lin(K.hexRGB(h));
    const dev = {phone: 0, laptop: 1, letter: 2}[P.device] ?? 0;
    return {uDev: [dev, P.mug ? 1 : 0, P.notebook ? 1 : 0, P.screen2 ? K.ease.io(K.sat((s.bt(1) - 1) / 1.2)) : 0], uTable: c(P.table), uKeyC: c(P.light), uAccent: c(P.accent || '#ffb347')};
  },
  texture(ctx, P, X) {
    const draw = (spec, x0) => {
      ctx.save(); ctx.translate(x0, 0); ctx.fillStyle = '#0b0c0f'; ctx.fillRect(0, 0, 512, 1024);
      const acc = P.accent || '#ffb347', S = spec || {};
      if (S.kind === 'message') {
        ctx.fillStyle = '#e9edf3'; ctx.font = '500 30px ' + X.SANS; ctx.fillText(S.title || 'Messages', 36, 90);
        let y = 160; for (const m of S.messages || []) { const me = m.from === 'me'; ctx.font = '400 26px ' + X.SANS;
          const words = String(m.text).split(' '), lines = []; let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > 300) { lines.push(line); line = w; } else line = t; } lines.push(line);
          const h = lines.length * 34 + 28, w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 36, x = me ? 476 - w : 36;
          ctx.fillStyle = me ? acc : '#23262d'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.fill(); ctx.fillStyle = me ? '#14100a' : '#e9edf3';
          lines.forEach((l, i) => ctx.fillText(l, x + 18, y + 40 + i * 34)); y += h + 22; }
      } else if (S.kind === 'text') {
        ctx.fillStyle = '#f2efe8'; ctx.fillRect(0, 0, 512, 1024); ctx.fillStyle = '#16171a';
        (S.lines || []).forEach((l, i) => { ctx.font = (i === 0 ? '500 36px ' : '400 28px ') + X.SANS; ctx.fillText(l, 40, 150 + (i ? 40 + i * 44 : 0)); });
      } else {
        ctx.fillStyle = '#7d8594'; ctx.font = '500 22px ' + X.MONO; ctx.fillText((S.app || 'App').toUpperCase(), 36, 80);
        ctx.fillStyle = '#e9edf3'; ctx.font = '400 30px ' + X.SANS; ctx.fillText(S.title || '', 36, 150);
        ctx.font = '300 74px ' + X.SANS; ctx.fillText(S.value || '', 36, 250);
        if (S.delta) { ctx.fillStyle = String(S.delta).trim().startsWith('-') ? '#ff6b6b' : '#43e08a'; ctx.font = '500 28px ' + X.MONO; ctx.fillText(S.delta + (S.sub ? '  ' + S.sub : ''), 36, 300); }
        ctx.strokeStyle = acc; ctx.lineWidth = 4; ctx.beginPath(); let y = 470;
        for (let i = 0; i <= 40; i++) { y += Math.sin(i * 1.7 + (S.value || '').length) * 9 - .6; ctx.lineTo(36 + i * 11, y); } ctx.stroke();
        (S.rows || []).forEach((r, i) => { ctx.fillStyle = '#1a1c21'; ctx.fillRect(36, 600 + i * 92, 440, 76); ctx.fillStyle = '#c9ced8'; ctx.font = '400 24px ' + X.SANS; ctx.fillText(r[0], 56, 646 + i * 92);
          ctx.textAlign = 'right'; ctx.fillText(r[1], 456, 646 + i * 92); ctx.textAlign = 'left'; });
        if (S.button) { ctx.fillStyle = acc; ctx.beginPath(); ctx.roundRect(36, 900, 440, 80, 40); ctx.fill(); ctx.fillStyle = '#14100a'; ctx.font = '500 30px ' + X.SANS; ctx.textAlign = 'center'; ctx.fillText(S.button, 256, 950); ctx.textAlign = 'left'; }
      }
      ctx.restore();
    };
    draw(P.screen, 0); draw(P.screen2 || P.screen, 512);
  },
  fog() { return [0, 0, 0, 0]; },
  camera(P, s, preset) {
    const K = Film.kit, lap = P.device === 'laptop';
    const presets = {
      pullback: lap ? [[2, 14, 26, 0, 9, 2, 40], [6, 22, 40, 0, 7, 0, 40], [12, 34, 58, -2, 5, -2, 38]] : [[1.2, 10, 10, 0, .4, -.6, 40], [3, 14.5, 17, 0, .4, -1, 40], [6, 22, 30, -2, 1, -3, 40], [10, 30, 44, -3, 2, -4, 38], [14, 38, 60, -4, 3, -5, 36]],
      descend: lap ? [[30, 70, 90, 0, 6, 0, 36], [16, 40, 56, 0, 7, 0, 38], [5, 18, 34, 0, 9, -2, 40]] : [[30, 60, 70, 0, 0, 0, 36], [16, 34, 40, 0, 1, -1, 38], [4, 16, 16, 0, .5, -.5, 40]],
      orbit: [0, 1, 2, 3].map(i => { const a = 1.2 + i * .35; return [Math.cos(a) * 40, 26, Math.sin(a) * 40, 0, lap ? 6 : 1, 0, 36]; }),
    };
    const v = K.fly(presets[preset] || presets.pullback, K.ease.io(s.u), s.t, .12);
    v.focus = K.v3.dist(v.ro, lap ? [0, 9, -9] : P.device === 'letter' ? [0, .1, -5] : [0, .5, 0]); v.aper = 30; return v;
  },
});
