# Design

## Colour

| Token (`look.*`) | Default | Use |
|---|---|---|
| `bg` | `#030405` | page and start card; one dark look, on purpose |
| `text` | `#eef1f6` | statements, captions, counter |
| `dim` | `#98a1b0` | place labels, secondary lines, axis labels |
| `line` | `#222730` | panel borders, chart axes |
| `accent` | `#ffb347` | the hero: "our" item in every scene, the accent path, highlighted bars |
| `accentText` | `#ffc46b` | equations and accent numbers drawn as text |

Colour carries meaning. The accent marks the main character and the explanation, and nothing else. Everything else (machines, crowds, other items) is cool: teal `#2ee6b0`, blue `#5fb4ff`, green LEDs. If the owner picks another accent, keep the rest cool and set both `accent` and `accentText` (a slightly lighter tint).

## Type

| Role | Face | Size at 1920×1080 |
|---|---|---|
| Statements (`void-type`) | IBM Plex Sans Light 300 | 62 px, centred (`params.size`) |
| Captions | IBM Plex Sans 400 | 29 px, line height 1.46, max 1300 px wide, bottom-left at 96 px, on a dark translucent panel |
| HUD place label | IBM Plex Mono 500 | 19 px, uppercase, tracked, dim |
| HUD counter | IBM Plex Mono 500 | 38 px, digits in groups of three |
| Equations | STIX Two Text italic | 72 px, `accentText`, above the caption |

Fonts load from Google Fonts. Offline, the browser falls back to system sans and serif; the film still plays.

## Layout

A fixed 1920×1080 stage scaled to the window. HUD top-left, caption bottom-left, nothing else on screen. Keep the subject of each shot in the upper two thirds and away from the bottom-left caption panel: choose camera keys that frame it there.

Text fades in by word (captions) or by line, with a stagger; the equation appears about 0.6 s before its caption.

Two look fields change the text layout for the whole film:

| Field | Values | Effect |
|---|---|---|
| `look.captions` | `panel` (default), `subtitle`, `none` | `panel` is the caption panel above. `subtitle` is one centred block of 30 px text at the bottom with no panel, and the equation centred above it. `none` draws no captions, so beats may leave `caption` out; overlays and narration carry the words. |
| `look.hud` | `panel` (default), `label`, `none` | `label` is the place label as bare tracked white text top-left, with the counter small and dim beneath it. |

Beat overlays (`overlays.md`) add pinned callouts, big numbers, fact chips, quote and list cards, and a headline. Keep the frame readable: at most three overlays on screen at once.

## Presets (`look.preset`)

A preset fills in every look field the storyboard leaves out, so `{"preset": "diorama", "accent": "#4fb3ff"}` keeps the rest of the preset and changes the accent. Presets live in `scripts/lib.mjs` (`LOOK_PRESETS`); add one there.

| Preset | Look |
|---|---|
| `diorama` | warm near-black `#070403`, orange accent `#ff6a2b`, warm grey text; `captions: subtitle`, `hud: label`; bloom .5, vignette .38. Made for the `diorama` archetype and the question format. |

## Finish (`look.grade`, or `scene.grade` for one scene)

| Key | Default | Notes |
|---|---|---|
| `exposure` | 1 | raise for dark scenes rather than brightening materials |
| `bloom` | .35 | glow around bright light; 0 for crisp 2D |
| `threshold` | 1 | what counts as bright enough to bloom |
| `contrast`, `saturation` | 1.05, 1.03 | keep near 1 |
| `vignette` | .3 | |
| `grain` | .035 | film grain; keeps gradients from banding |
| `ca` | .0016 | chromatic aberration at the edges; 0 for charts |
| `tint` | `[1,1,1]` | multiply colour per channel, e.g. `[1, .97, .92]` for warm |

Each archetype already sets sensible grade values; override only what a shot needs.

## From theme to settings

`brief.theme` is the owner's look and mood, in their words. Translate it once into tokens, a finish and scene choices, then keep every scene inside it. The starting points below are meant to be adjusted:

| Mood | `look.accent` | `look.grade` | Places and rooms |
|---|---|---|---|
| Night-time infrastructure (the default) | amber `#ffb347` | defaults | `hall`, `network`, `city`, `landscape` with `sky: night` or `blue-hour`; rooms `server`, `hum`, `city` |
| Warm and personal | soft coral `#ff8a6b` | `tint: [1, .97, .92]`, `grain: .045`, `bloom: .3` | `tabletop`, `macro` on `wood` or `paper`, `landscape` with `sky: dawn`; rooms `room`, `wind` |
| Clinical and precise | cool white `#e8f4ff` with cyan `#7fdcff` for `accentText` | `saturation: .9`, `bloom: .2`, `grain: .02`, `ca: 0` | `slabs`, `macro` on `glass` or `metal`, `chart2d`; rooms `glass`, `machine` |
| Urgent, high stakes | red `#ff5a4f` | `contrast: 1.12`, `vignette: .4` | `city`, `field` with `cluster`, `landscape` with `sky: night`; rooms `city`, `sub` cues on the turns |
| Calm and natural | green `#9be37a` | `tint: [.97, 1, .96]`, `bloom: .3` | `landscape` with `sky: day` or `dawn`, `field` with `drift`; rooms `wind`, `water` |
| Warm product render, one object explained | `preset: diorama` (orange `#ff6a2b`) | preset | `diorama` with overlays, `chart2d` for one curve; rooms `room`, `machine` |

Whatever the mood, keep these:

- One accent colour, used only for the hero and the explanation. Everything else stays cool (the `diorama` preset's warm background is the exception: there the objects stay neutral and only the hero glows).
- Text stays light on the dark `bg`. The film has one dark look; a light-background theme is out of scope.
- Check the accent against the bloom. A pale accent such as cool white blooms to a blank shape; lower the hero glow or the `bloom` if it does.
