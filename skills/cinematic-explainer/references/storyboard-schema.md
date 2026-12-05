# Storyboard schema

One JSON file per film. `validate.mjs` checks it; `build.mjs` refuses one with errors. `examples/demo.storyboard.json` (journey format) and `examples/question.storyboard.json` (question format) are complete examples.

## Top level

| Field | Required | Meaning |
|---|---|---|
| `title` | yes | film title; start card and browser tab |
| `brief` | yes | the owner's answers to the intake questions (below) |
| `subtitle` | | one line under the title on the start card |
| `format` | | story format: `journey` (default, `story.md`) or `question` (`story-question.md`); it sets which rules the validator applies |
| `unit` | journey | `{label, seconds?}`: the human-sized unit the film lives inside ("a heartbeat", 0.8) |
| `counter` | | `{format, start, decimals?, prefix?, suffix?}`. `format`: `clock`, `duration`, `year`, `number`, `none` (default) |
| `voice` | | `{tts, rate, say, sayRate, enabled}`: `tts` is Claude's voice (`buttery`, `airy`, `glassy`, `rounded`), `rate` its speed (1 = normal); `say` the macOS voice name for the files (`Samantha`), `sayRate` its words per minute (165); `enabled: false` turns narration off |
| `look` | | `preset`, colour tokens, `captions`, `hud` and `grade` (see `design.md`) |
| `props` | | `{name: {parts: [...]}}`: reusable diorama objects; a diorama object with `"prop": "name"` gets a copy of its parts, so the same thing can appear in several scenes |
| `customOverlays` | | paths to overlay `.js` files, relative to the storyboard (`overlays.md`) |
| `scenes` | yes | 1 or more; 6 to 9 works best |
| `sources` | | `[{id, claim, cite?, url?}]`; every id unique, each with a `cite` or a `url` |

## Brief

The owner's answers to the intake questions (SKILL.md step 1), kept in the storyboard so every later step can check against them. Write them in the owner's words.

| Field | Required | Meaning |
|---|---|---|
| `theme` | yes | the look and mood, and the accent colour: `"night-time infrastructure, amber hero"` |
| `audience` | yes | who watches, what they already know, where they see it |
| `message` | yes | the one sentence the viewer should leave with |
| `duration` | yes | target length in seconds; add `durationHard: true` when it is a limit |
| `voice` | yes | the narrator character: `"calm documentary narrator, female, normal pace"` |
| `references` | | `[{title, url?, note}]`: what to take from each; `[]` when there are none |

## Scene

| Field | Meaning |
|---|---|
| `id` | lowercase letters and digits, starting with a letter; unique. Deep link `#<id>-<beat>` |
| `title` | shown in the scene overview (O key) |
| `place` | HUD label, uppercase, `·` between parts: `"SEA FLOOR  ·  SUBMARINE CABLES"` (not needed for `void-type`) |
| `archetype` | a built-in name (`archetypes.md`), or the name a custom file registers |
| `custom` | path to a custom archetype `.js`, relative to the storyboard |
| `params` | overrides the archetype's defaults |
| `camera` | a preset name, or `{keys, focus, aper, drift}` (`cinematography.md`) |
| `enter` | transition into this scene: `fade` (default), `lid`, `warp`, `cut` |
| `room` | room tone name or custom tone object |
| `grade` | per-scene finish overrides |
| `hud` | `false` hides the place label and counter for this scene |
| `beats` | 1 to 3 beats (journey) or 1 to 6 (question) |

## Beat

| Field | Meaning |
|---|---|
| `caption` | required unless `look.captions` is `none`; at most 2 lines and 28 words; `\n` breaks the line |
| `narration` | what is spoken; written for the ear |
| `equation` | amber line above the caption; `_{sub}` and `^{sup}` |
| `sub` | smaller dim line (statements in `void-type`) |
| `overlays` | `[{type, ...}]`: callouts, stats, chips, quotes, cards, headlines and labels drawn over this beat (`overlays.md`) |
| `sources` | ids from `sources[]`; required when caption, narration, equation, sub or the text of an overlay contains a digit |
| `counterTo` | value the counter eases to across this beat |
| `counterText` | text shown instead of the counter for this beat (`"T − 9 h"`) |
| `cue` | sound at the beat start (`cinematography.md`) |
| `minDur` | shortest length in seconds (default 5) |
| `audio`, `narrationDur`, `narrationHash` | written by `narrate.mjs`; do not edit by hand |

A beat lasts `max(minDur, narration length + 1.2 s)`. Before `narrate.mjs` runs, the narration length is estimated at 150 words per minute; after, it is the real recording. Transitions add 1.3 s (`fade`, `warp`), 1.8 s (`lid`) or nothing (`cut`) between scenes.

## Validator

Errors (the build stops):

- an unknown `format`; missing `title`, `unit.label` (journey format), or scenes; a missing `brief` or brief field (`references` excepted), a `duration` that is not a number of seconds, or `references` that is not a list; unknown counter format or TTS voice
- bad, duplicate or unknown scene id, archetype, `enter`, `room`, `cue`; a missing custom file
- a scene with no beats or more than the format allows (3 journey, 6 question)
- an unknown `look.preset`, `look.captions` or `look.hud`; an unknown overlay type or a missing `customOverlays` file; a diorama object whose `prop` is not in `props`
- a caption over 2 lines or 28 words
- a digit in a beat with no source, or a source id not in `sources[]`; a source with no `cite` or `url`
- unbalanced braces in an equation; a missing audio file

Warnings (read each one):

- a scene count outside the format's range (5 to 10 journey, 4 to 12 question); a film under 90 s or over 8 minutes
- a film more than 20% longer or shorter than `brief.duration`, or any longer when `durationHard` is set
- a scene with no `place`; a beat with no narration or over 120 words of it
- journey: the second-to-last scene never says "you"
- question: the opening scene asks no question, or the closing scene does not use the opening scene's archetype
- `chart2d` data with numbers but no source on the scene
