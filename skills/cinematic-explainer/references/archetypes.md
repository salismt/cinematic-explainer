# Archetypes

A scene's `archetype` picks one of these. `params` override its defaults (read the defaults at the top of `engine/archetypes/<name>.js`). `examples/catalogue.storyboard.json` has one working scene of every type and variant: build it to see them.

On beat 2 every 3D archetype turns its hero (the one "ours" item) to the accent colour and pulls focus onto it.

## void-type (2D)

Black frame, statement set large and centred. Opening and closing scenes, and any idea with no honest picture.
Params: `size` (62), `y` (470), `showCounter` (true), `glow` (.6), `glowColor`. Beat field `sub` adds a smaller dim line. No HUD place label.

## hall (3D, metres)

An aisle between two rows of repeating units under ceiling lights. Servers, archive shelves, hospital beds, lockers, warehouse racks.
Params: `pattern` (`leds`, `bars`, `cells`, `none`), `spacing`, `height`, `depth`, `aisle`, `length`, `ceiling`, `lightSpacing`, `light`, `lightIntensity`, `body` (unit colour), `density`, `blink`, `led1`, `led2`, `haze`, `floor` (`tiles`, `polished`), `reflect`, `heroZ` and `heroSide` (where the hero unit stands), `heroGlow`, `accent`.
Cameras: `dolly` (down the aisle), `crane` (rise and look down the rows), `push` (straight at the hero).

## macro (3D, centimetres)

A hero object on a surface, shot close with shallow focus. Chips, pills, coins, cards, seeds, tools.
Params: `surface` (`pcb`, `wood`, `slate`, `paper`, `metal`, `glass`), `surfaceColor`, `scale`, `hero` (point to focus on), `heroPart`, `parts` (up to 12), `path` (points `[x, z]` on the surface that a signal travels on beat 2), `printText` (lines printed on the part with `print: true`; invent the marking), `light`, `bokeh` (three colours for out-of-focus lights).
A part: `{type: box|cyl|sphere|capsule|torus, pos: [x,y,z], size: [...], mat: plastic|metal|gold|ceramic|emissive, color, rough, round, print, repeat: [nx, stepX, nz, stepZ], ring}`. `repeat` makes a grid; `ring` repeats around a square of that half-size (pins, pads).
Cameras: `orbit` (default), `rack` (low, across the surface), `top` (descending overhead).

## landscape (3D, metres)

Open ground, one structure, a sky by time of day. Towers, bridges, wind farms, plants, a lone building.
Params: `structure` (`tower`, `building`, `turbine`, `none`), `height`, `base`, `top`, `sky` (`blue-hour`, `night`, `dawn`, `day`), `hills`, `ground`, `chain` (number of distant copies toward the horizon), `chainSpacing`, `chainAngle`, `beam` (beat 2: a beam leaves the top with a packet riding it), `windows`, `light` (warning light), `accent`.
Cameras: `rise` (default, up the structure), `orbit`, `flyover`, `horizon` (along the chain).

## slabs (3D, metres)

Data as edge-lit glass panes standing in queues, one column per category. Order books, rankings, budgets, waiting lists.
Params: `columns` (item count per column, up to 24), `split` (columns before it use `colorA`, the rest `colorB`), `highlight` (`[column, position]` of "ours"), `gap`, `depth`, `paneW`, `paneH`, `colorA`, `colorB`, `churn` (share of panes that flicker), `accent`.
Beat 1: panes flicker (churn). Beat 2: the panes ahead of ours drain away and ours moves to the front.
Cameras: `sweep` (default, high to close), `queue` (along our column), `top`.

## network (3D)

Nodes joined by arcs of light on a dotted globe or a dark plane. Routes, cables, supply chains, messages, referrals.
Params: `shape` (`globe`, `plane`), `nodes` (`[{at: [lat, lon]}]` on the globe, `[{at: [x, z]}]` on the plane, up to 16), `edges` (`[[a, b], ...]`, up to 16), `path` (edge indices that light in the accent on beat 2), `hero` (node the camera favours), `land`, `edge`, `accent`, `spin`.
Beat 1: traffic pulses on every edge. Beat 2: the path lights and one pulse rides it end to end.
Cameras: `orbit` (default), `close` (globe only, moves in throughout).

## tabletop (3D, centimetres)

The "you" scene: a phone, laptop or printed letter on a wooden table in morning light, with a mug and a notebook.
Params: `device` (`phone`, `laptop`, `letter`), `table`, `mug`, `notebook`, `light`, `accent`, `screen` (beat 1) and `screen2` (beat 2, optional; the screen cross-fades to it).
Screens: `{kind: "app", app, title, value, delta, sub, rows: [[label, value]], button}`, `{kind: "message", title, messages: [{from: "me"|"them", text}]}`, `{kind: "text", lines: []}`. Invented app names only.
Cameras: `pullback` (default, starts on the screen), `descend` (from high), `orbit`.

## city (3D, metres)

Night blocks with lit windows and car lights. Markets, populations, institutions: many places at once.
Params: `block`, `street`, `maxHeight`, `lit` (share of windows lit), `windows`, `heroHeight` (the centre building), `traffic`, `haze`, `accent`.
Cameras: `flyover` (default), `street` (low between blocks), `orbit`.

## field (2D)

Up to 260 glowing particles at random depths that rearrange themselves. Crowds, money, patients, molecules, votes.
Params: `count`, `groups` (`[{share, color}]`, up to 3), `hero` (particle index) or `heroGroup`, `formations` (one per beat: `drift`, `cluster`, `line`, `ring`, `split`, `grid`), `attractors` (`[[x, y]]` for `cluster`, up to 4), `accent`, `background`.

## chart2d (2D)

A crisp chart on a dark lit field, for content with no physical place. At most two per film.
- `type: "line"`: `data: {labels: [], series: [{name, values: [], color?}]}`, `unit`, `highlight` (label index called out on the last beat).
- `type: "bar"`: `data: {labels: [], values: []}`, `unit`, `highlight` (bar index).
- `type: "timeline"`: `events: [{at, label}]` revealed across the beats, `highlight`.
- `type: "compare"`: `items: [{label, value, unit?}]` (two or three big numbers), `highlight`, `ratio` (text shown on the last beat).
- `marker` (line only): `{from, to, dur?, label?}`: on the last beat a dot slides along the first series from `from` to `to` (0 to 1 of its length), with drop lines to both axes.
Every number drawn here needs a source on the scene's beats.

## diorama (3D, free units)

Clean objects floating on a warm dark void, lit like a product render. Chips, devices, machines, tokens, appliances, and the props for an analogy (a sponge, a bucket, a queue of blocks). The workhorse of the question format; pair it with `look.preset: "diorama"` and beat overlays.
Params:
- `objects`: `[{id, parts | prop, pos, rot, scale, show, glow, beat}]`. `rot` is degrees about the vertical axis; `show: false` hides it until a beat shows it; `glow` (0 to 1) lights the parts marked `lit` (all parts when none is marked); `beat` holds per-beat changes, keyed by beat number: `{"2": {"pos": [1, 0, 0], "rot": 30, "scale": 1.2, "show": true, "glow": 1}}`, eased over 1.2 s.
- A part: `{type: box|cyl|sphere|capsule|torus, pos, size (half-extents), mat: plastic|metal|glossy|emissive, color, rough, round, rot, repeat: [nx, stepX, nz, stepZ], lit}`. `pos` of a repeated part is the centre of the run.
- `flows`: `[{path: [[x, y, z], ...], color, count, speed, size, beats: [2, 3]}]`: glowing dots running along a path, on the listed beats (all when omitted).
- `view`: `{target, dist, yaw, pitch, fov}`; `target` can be an object id. `shots`: per-beat camera changes keyed by beat number, eased over 1.6 s, so one scene can visit several objects. `spin` (degrees per second), `aper`, `background`, `rim`, `light`, `dust`.
- At most 24 parts and 16 flow dots per scene.
Anchors for overlays: an object id (`"pump"`) is the top of the object; `"pump.2"` is the top of its third part.
Cameras: `orbit` (default, slow turn), `push` (slow move in), `static`.

## Custom scenes

When nothing fits, write `<name>.js` next to the storyboard and set `"custom": "<name>.js"` instead of `archetype` (keep `archetype` as the name it registers). Copy the closest built-in file as a start. The interface:

```js
Film.archetype('name', {
  kind: '3d',              // or '2d' (then glsl defines main() and writes o = vec4(colour, 1e4))
  far: 80,                 // ray length
  defaultCamera: 'orbit',
  defaults: {...},         // params, merged under scene.params
  glsl: `...`,             // 3D: define vec2 map(vec3 p) -> (distance, material id), vec3 shade(p, n, rd, id, t), vec3 sky(rd)
  uniforms(P, s) { return {uName: value}; },   // per frame; s = {t, u, beat, bt(j), bp(j), n, T, sc}
  camera(P, s, preset) { return {ro, ta, fov, roll, focus, aper}; },  // Film.kit.fly(keys, u, t) does the spline
  fog(P, s) { return [r, g, b, density]; },
  texture(ctx, P, X) {},   // optional: draw on a 1024x1024 canvas once; sample it in GLSL as tTex
  draw(L, P, s, X) {},     // optional: text and 2D drawing on the text layer (see chart2d.js); X.project([x,y,z]) gives stage pixels
  anchor(P, s, name) {},   // optional: world point for an overlay's `at` given as a name (see diorama.js)
  grade: {...}, hud: true, captions: true, scrim: 1,
});
```

GLSL helpers available in 3D scenes: `sdBox`, `sdBox2`, `sdCylY`, `sdCapsule`, `sdTorusY`, `opU`, `smin`, `march`, `marchFast`, `calcNormal`, `ambOcc`, `softShadow`, `lightUp(alb, rough, metal, n, v, l, lightColour)`, `jitter3`, `hash11`, `hash21`, `hash22`, `vnoise`, `fbm`, `toLin`, `toSrgb`, and uniforms `uTime`, `uRes`, `tTex`, `gPx` (pixel size at distance 1).

Pitfalls seen while building the catalogue:

- A distance that ignores part of space (empty grid cells, the space above a row of objects) makes the march crawl and shade garbage. Bound every empty region with a real lower-bound distance.
- Bright emissive surfaces close to the camera with a wide aperture bloom to a white frame. Lower `aper`, emission, or move the camera.
- Rotations: work out which way a rotated part faces before writing its shading; a sign error puts it inside the table.
- Shade in linear colour (`toLin` for hex colours) and return HDR values around 0 to 4; the post chain tone-maps.
