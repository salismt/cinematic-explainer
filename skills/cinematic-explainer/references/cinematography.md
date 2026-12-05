# Cinematography

## Camera

Every 3D archetype has named presets (listed in `archetypes.md`). Set `scene.camera` to a preset name, or give your own path:

```json
"camera": {"keys": [[ex, ey, ez, tx, ty, tz, fov], ...], "focus": 6.5, "aper": 12, "drift": 0.03}
```

- `keys` are eye position, target and field of view in degrees. The camera flies a smooth spline through them across the whole scene, eased at both ends, with a slow hand-held drift and a slight bank into turns. Three to five keys is plenty.
- `focus` is the distance from the eye that is sharp; `aper` is how shallow the focus is (0 is all sharp, 4 to 12 is gentle, 30 is macro). Presets pull focus onto the hero during beat 2; a custom path keeps the values you give.
- Units are each archetype's own (metres for `hall`, `city`, `slabs`; centimetres for `macro`, `tabletop`).

Rules of thumb:

- **Move slowly.** One scene is one shot. The camera travels a short distance across 10 to 20 seconds.
- **End on the hero.** The last key frames the accent object in the upper two thirds, clear of the caption panel at bottom-left.
- **Never enter geometry.** A key inside a wall, pane or object fills the frame with a blurred surface. If a shot shows a soft, blown-out or black frame, check the keys against the scene's sizes first.
- **Beat 2 is closer than beat 1.** Explain from close, establish from wide.

In the question format the camera moves more often: a `diorama` scene of 4 to 6 short beats visits a different object or part on each beat through `params.shots` (`archetypes.md`), easing between them over 1.6 s. The rules above still hold within each move: slow, closer for the explanation, never inside an object, the subject clear of the subtitle at the bottom centre.

## Transitions (`scene.enter`)

| Value | Feel | Sound |
|---|---|---|
| `fade` (default) | cross-dissolve, 1.3 s | whoosh |
| `lid` | an eyelid closes to a line and opens on the next place, 1.8 s; use it to leave and return to the unit | low thud and rumble |
| `warp` | radial zoom into the next place, 1.3 s; use it for "going inside" | whoosh |
| `cut` | hard cut | thud |

Use `lid` for the first move out of the opening and the return to the closing frame. Use `warp` at most twice.

## Room tone (`scene.room`)

A continuous bed that retunes smoothly at each scene: `silence`, `hum` (low electrical), `server` (fans and hum), `machine` (close electronics), `wind`, `room` (quiet interior), `city`, `space` (deep, airy), `water`, `glass` (thin and bright).

You can also give a custom tone as an object: `{"nf": 300, "nq": .6, "ng": .12, "df": 50, "dg": .08, "lfo": 40}` (noise band centre in Hz, its Q and level; drone pitch in Hz and level; how far the noise band wanders).

## Cues (`beat.cue`)

Played when the beat starts. Without one, beat 1 is silent and later beats get a `tick`.

| Cue | Sound | Use for |
|---|---|---|
| `tick` | short high click | a small step, a list item |
| `bell` | soft two-tone bell | the equation lands |
| `chime` | three rising notes | something arrives or succeeds |
| `pulse` | bright high blip | a signal fires |
| `beam` | rising airy sweep | something launches or travels |
| `fill` | nine ticks then a bell | a queue or count fills up |
| `rise` | slow rising noise | tension, a build |
| `sub` | deep sub drop | a statement on black, a reveal |
| `thud` | low knock | a stop, a cut |
| `whoosh`, `lid` | as the transitions | |
| `none` | nothing | |

Sound is synthesised in the page, so the MP4 gets the same soundtrack, rendered offline.
