# Cinematic Explainer

An agent skill that turns any content into a short cinematic explainer film. The content can be an article, a report, notes or a process.

A film runs 2 to 6 minutes, in one of two story formats:

- **Journey** (the default): it moves through a series of 3D places in causal order, with a counter that runs across the whole film, two-line captions and amber equations.
- **Question**: it asks a question about one object, explains it one mechanism at a time with floating objects, pinned callouts and numbers that count up, and answers it back on the first object.

Both have narration and synthesised sound. The result is a single HTML page, which can be published as a Claude artifact, and an MP4.

No Blender, no 3D models and no stock footage are involved. Every place is a signed-distance field, which the agent writes as GLSL and the GPU draws by ray marching. The agent writes the story, the script and the scenes. Scripts check the storyboard, record the narration, build the page, screenshot every beat and render the video.

![A macro shot of a chip: an optical module on a circuit board, shallow focus, with a caption and running clock](assets/frame-macro.jpg)

## How it works

1. **Intake.** The skill starts by asking you six things, each with a suggested answer drawn from your content:
   - the theme and accent colour,
   - the audience,
   - the key message,
   - the duration,
   - the narrator's voice,
   - any references you like (optional).
2. **Story.** It applies the formula of the chosen format. The journey format uses:
   - one unit the audience can feel (a heartbeat, an hour),
   - four to seven places in causal order, two beats each (what happens here, then the law or number that explains it),
   - one running counter,
   - a turn to "you",
   - an ending back at the unit.
   The question format uses a hook question, one mechanism per scene (each with a picture, an analogy, a sourced number and its price), the answer, and a return to the first object. A new format is a rules file in `scripts/formats/` plus its reference doc.
   You approve a one-page beat sheet before any script is written.
3. **Script.** Captions are for reading and narration is for listening, so each is written separately. Every number needs a source. `validate.mjs` enforces these rules.
4. **Scenes.** Each place uses one of 11 archetypes: void-type, hall, macro, landscape, slabs, network, tabletop, city, field, chart2d and diorama. A custom GLSL scene is used when none fits.
   Beat overlays put words on the picture: callouts pinned to a part, a counting stat with its source, fact chips, quote and list cards, and a headline. Custom overlays are one small file each.
   Look presets (`diorama`) set the colours, caption style (panel, subtitle or none) and HUD in one line.
5. **Voice.** `narrate.mjs` records each beat with a macOS voice to MP3, and beat timing follows the recordings. In a Claude artifact, signed-in viewers hear Claude's own voice instead.
6. **Check, publish, render.**
   - A headless browser screenshots every beat and flags black frames and console errors.
   - You review the film in a browser.
   - It is published as an artifact.
   - `render.mjs` produces a 1080p MP4 through Playwright and ffmpeg.

![A dotted globe with an amber cable route and the equation t = d · n / c](assets/frame-network.jpg)

Both frames come from the demo film, `examples/demo.storyboard.json`.

## Install

Claude Code:

```
/plugin marketplace add salismt/skills
/plugin install cinematic-explainer@salismt-skills
```

Other agents (Codex, Cursor, OpenCode and others):

```bash
npx skills add salismt/cinematic-explainer
```

Or copy `skills/cinematic-explainer/` into `~/.claude/skills/`.

Then ask: "Turn this report into a cinematic explainer."

## Requirements

- Node 18 or later, for validating, narrating and building.
- For screenshots and the MP4: run `npm install` and `npx playwright install chromium` in `skills/cinematic-explainer/scripts/`, and install `ffmpeg`.
- Narration uses macOS `say`. On other systems, record the audio yourself and set each beat's `audio` and `narrationDur`.
- A GPU with WebGL 2. It has been tested in Chromium on Apple silicon. Safari and phones are untested.

## Limits

- No people, faces or animals: signed-distance fields render hard surfaces well and organic forms badly.
- Claude's voice reaches only viewers signed in to claude.ai. Everyone else, and the MP4, hears the macOS voice, and the two voices differ.
- Rendering at 1080p takes about 0.4 s per frame on an M-series Mac, so a 3-minute film takes about 35 minutes.

## Structure

```text
skills/cinematic-explainer/
├── SKILL.md              workflow, intake questions, rules
├── references/           story formats, voice, design, cinematography, archetypes, overlays, storyboard schema
├── engine/               WebGL2 player, post-processing, sound, narration, 11 archetypes, 7 overlays
├── scripts/              validate (with per-format rules), narrate, build, shots, render
└── examples/             a journey film, a question film and a catalogue of every archetype
```

## License

MIT
