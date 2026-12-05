# Overlays

Overlays are words and numbers drawn over the picture on one beat: a label pinned to a part, a big number that counts up, a fact tag, a quote or list card, a headline. They are how the question format puts text on screen without a caption panel, and they work in every archetype and look.

```json
"overlays": [
  {"type": "callout", "at": "loop.2", "text": "compressor"},
  {"type": "stat", "value": 3, "from": 1, "suffix": "×", "label": "heat out per unit of electricity", "source": "US DOE guide", "keep": true}
]
```

Every overlay lives from its beat's start (plus `delay` seconds) until the next beat starts. `keep: true` holds it to the end of the scene. Digits in an overlay's text count like digits in a caption: the beat needs `sources`.

## Placing them

- `at`: a point in the 3D scene, `[x, y, z]`, or a name the archetype knows. In `diorama`, `"pump"` is the top of the object `pump` and `"pump.2"` is the top of its third part. The overlay follows the point as the camera moves. In 2D scenes `at` has no point; use `pos`.
- `pos`: a fixed point on the 1920×1080 stage.

## Types

| Type | Fields | Draws |
|---|---|---|
| `callout` | `at`, `text`, `side` (`left`/`right`, default away from the centre), `lift` (90), `reach` (150) | a dot on the point, an elbow leader up and out, the text in tracked capitals |
| `label` | `at` + `dy` (60) or `pos`, `text`, `accent` | a dim line in capitals centred under an object, for naming things side by side |
| `stat` | `value` (number counts up from `from`; text shows as is), `from`, `prefix`, `suffix`, `decimals`, `label`, `source`, `pos` ([1500, 420]), `count` (1.6 s), `size` | a big number in the accent colour, what it measures, and whose figure it is |
| `chip` | `text`, `tone` (`bad` red, `good` green, else dim), `pos` or `at` + `dy` (90) | a small outlined fact tag |
| `quote` | `text`, `by`, `pos` (top-left, [1220, 640]), `width` (600) | a dark card with a quote mark, the line, and who said it and when |
| `card` | `title`, `items`, `add`, `pos` (top-left, [1180, 560]) | a titled list; `add` appears last in the accent colour |
| `headline` | `text` (words in `*stars*` in the accent), `y` (150), `size` (60) | one bold line at the top centre; use it once, for the hook |

## Rules

- Say whose number it is. A `stat` gets a `source` line ("maker's figure", "independent test, 2025"), and the beat cites it in `sources`.
- Draw no real logos, and put no real person's words in a `quote` unless the owner has agreed to it. Quote cards for published, attributed statements need a source entry like any number.
- One idea per beat: a callout or two, or one stat, or one card. Not all at once.

## Custom overlays

Write a file next to the storyboard and list it in `customOverlays`:

```js
Film.overlay('arrow', (L, o, x) => {
  // L: text layer (L.put, L.panel, L.measure, L.wrap, L.ctx on a 1920x1080 stage)
  // o: this overlay's fields; x: {t (seconds since it appeared), out (0..1 fade-out), project(at), LOOK, ease, sat, mix, s, P}
  const p = x.project(o.at); if (!p) return;
  L.put('→ ' + o.text, p[0], p[1], {kind: 'mono', size: 20, color: x.LOOK.accent, t: x.t, out: x.out});
});
```

The validator reads the `Film.overlay('name'` calls in those files, so the new type is known. The built-in types are in `engine/overlays/`, one file each; copy the closest one as a start.
