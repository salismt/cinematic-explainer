---
name: cinematic-explainer
description: Turn any content (an article, a report, a doc, notes, a process) into a short cinematic explainer film, 2 to 6 minutes of ray-marched 3D places, a running counter, captions, amber equations, narration and synthesised sound, published as a Claude artifact and rendered to MP4. It starts by asking the owner for the theme, audience, key message, duration, voice character and any references. Use when asked to make a cinematic explainer, an explainer film or video, or to turn a piece of content into a movie.
---

# Cinematic explainer

A film is one JSON storyboard. The engine in `engine/` turns it into one HTML file. No Blender, no models and no stock footage are involved: every place is a signed-distance field drawn on the GPU. Scripts in `scripts/` check the storyboard, speak the narration, build the page, screenshot every beat and render the MP4.

The method matters more than the code: one human-sized unit, a few physical places in causal order, two beats per place, one running counter, a turn to "you", and an ending back at the unit. Read `references/story.md` and `references/voice.md` before writing a word.

## Workflow

Paths to `engine/`, `scripts/`, `references/` and `examples/` are relative to this skill's folder. The first time, run `npm install` and `npx playwright install chromium` in `scripts/`, and install `ffmpeg`, for screenshots and MP4 rendering. Checking, narrating and building need only Node.

Work in a folder of its own, outside any repository (for example `~/films/<slug>/`; create it). Keep `storyboard.json` there; `audio/`, `dist/` and the MP4 are generated.

1. **Intake.** Before anything else, ask the owner the questions below. Read the source content first so you can propose a default for each, and then the owner can accept a default with one word. Ask everything in one message, or with the question tool (at most four per call). Skip only a question the request already answers. Do not start step 2 until the five required answers are in. Record them in the storyboard's `brief` (`references/storyboard-schema.md`). `validate.mjs` refuses a storyboard without them.

   | # | Ask | Required | Where the answer goes |
   |---|---|---|---|
   | 1 | **Theme**: the look and mood (for example night-time infrastructure, warm and personal, clinical and precise), and the accent colour (amber `#ffb347` by default) | yes | `brief.theme`, then `look`, grade, archetypes and room tones (`references/design.md`, "From theme to settings") |
   | 2 | **Audience**: who will watch it, what they already know, and where they will see it (a talk, a shared link, social media) | yes | `brief.audience`; sets the jargon level and how much each beat explains |
   | 3 | **Key message**: the one sentence the viewer should leave with | yes | `brief.message`; the closing scene says it, and every scene must lead to it (`references/story.md`) |
   | 4 | **Duration**: the target length, whether it is a hard limit, and whether an MP4 is needed as well as the artifact | yes | `brief.duration` in seconds; sets the scene count (`references/story.md`, "From duration to scenes"); the validator warns when the film is more than 20% off |
   | 5 | **Voice character**: who is speaking (a calm documentary narrator, a friendly guide, a precise engineer), their pace, and a male, female or neutral voice | yes | `brief.voice`, then `voice.tts`, `voice.rate`, `voice.say` and `voice.sayRate`, and the writing register (`references/voice.md`, "Voice character") |
   | 6 | **References**: any film, video, artifact or page whose style, pacing or tone they want, and what they like about each | no | `brief.references`; study them for pacing, shots and tone, never for code or script text |

   If the owner has not given source content, ask for that too: the film explains something that already exists.
2. **Facts.** List every claim and number you will use in `sources[]`, each with a citation. Use only numbers the source content or a primary source gives. Never invent one. If a number you need has no source, ask the owner or drop it.
3. **Story.** Pick the unit and the counter, then the places and the turn (`references/story.md`). Write a one-page beat sheet. Start it with the brief (theme, audience, key message, duration, voice), then give one line per beat saying what is on screen and what it explains. End it with the closing line that delivers the key message.
   **Checkpoint 1: show the owner the beat sheet and wait for a yes before scripting.**
4. **Script.** Write the caption and narration for every beat (`references/voice.md`). Run `node scripts/validate.mjs storyboard.json` until it reports 0 errors. Read every warning and fix it or know why it stays.
5. **Visuals.** Give each scene an archetype, params, a camera preset and a room tone (`references/archetypes.md`, `references/cinematography.md`). Write a `custom` archetype only when nothing in the catalogue fits; see "Custom scenes" in `references/archetypes.md`.
6. **Narrate.** `node scripts/narrate.mjs storyboard.json` speaks every beat with macOS `say`, writes `audio/*.mp3` and stores the real lengths, so beat timing follows the voice. It must run outside a sandboxed shell, because speech synthesis is blocked there.
7. **Build and check.** `node scripts/build.mjs storyboard.json --out dist`, then `node scripts/shots.mjs dist`. Look at every `dist/shots/*.jpg` yourself. Fix shader errors, black or blown-out frames, a camera inside geometry, or captions over the subject, then build again.
   **Checkpoint 2: open `dist/index.html` in the browser pane for the owner to watch, and wait for a yes before publishing.**
8. **Publish.** Where the Claude artifacts tools are available, publish `dist/index.html` and `dist/audio/*` with `publish_files` (files at `index.html` and `audio/<name>.mp3`; never M4A, which blocks sharing outside the organization), then `declare_capabilities` with `{tts: {}}` so signed-in viewers hear Claude's voice. It starts private; the owner decides who sees it. Without those tools, `dist/` is a static site: host it anywhere, or share the MP4.
9. **Render.** `node scripts/render.mjs dist --out <slug>.mp4` in the background (`run_in_background`). It takes about 0.4 s per frame at 1080p with `--sub 4` on an M-series Mac, so a 3-minute film takes roughly 35 minutes. Check the result: `ffprobe` reports 1920×1080, 30 fps, an AAC audio stream and the expected duration. Pull a few frames with `ffmpeg -ss <t> -frames:v 1` and compare them with the shots.

For a quick look at a draft, use `render.mjs dist --w 960 --h 540 --sub 1`, which runs at about 30 frames a second.

## Rules

- Captions are at most 2 lines and 28 words; narration speaks; numbers need sources. `validate.mjs` enforces these and the build refuses a storyboard with errors.
- Draw no real brand, logo, person or face. Apps, chips and companies on screen are invented. Real names belong only in `sources[]`.
- Say what is illustrative. If the counter is a composite, distances are compressed or a scene is a simplification, the narration says so once.
- Never copy code or script text from someone else's film. The engine here is clean-room; keep it that way.
- Nothing confidential (an employer's or a client's data, private documents) goes into a film, a storyboard or a source list unless the owner says it may be published.

## Files

| Path | What it is |
|---|---|
| `references/story.md` | the formula, and how to map four content shapes onto it |
| `references/voice.md` | caption, narration, sourcing and honesty rules, with a checklist |
| `references/design.md` | colour, type and layout tokens, and how to change them |
| `references/cinematography.md` | cameras, focus, transitions, room tones and sound cues |
| `references/archetypes.md` | every scene type: what it suits, its params, its cameras, and how to write a custom one |
| `references/storyboard-schema.md` | every storyboard field |
| `engine/engine.js`, `engine/template.html`, `engine/archetypes/*.js` | the player, post-processing, sound, narration and scene types |
| `scripts/validate.mjs`, `narrate.mjs`, `build.mjs` | Node only |
| `scripts/shots.mjs`, `render.mjs` | need `npm install` in `scripts/` and `npx playwright install chromium`; `render.mjs` also needs `ffmpeg` |
| `examples/demo.storyboard.json` | "Press Send", a six-scene reference film |
| `examples/catalogue.storyboard.json` | one scene of every archetype and variant, for checking the engine |

## Known limits

- People, faces and animals are out of scope: SDF scenes do hard surfaces well and organic forms badly. Use places, objects, particles (`field`) or charts instead.
- Claude's own voice (`tts`) reaches signed-in claude.ai viewers only. Everyone else, and the MP4, hears the `say` voice. The two voices differ.
- The film needs WebGL 2. It was checked in Chromium on macOS (window and headless). Safari and phones are not checked.
- A `custom` scene usually needs several build-and-look passes. Budget for it.
- `narrate.mjs` is macOS only. On another system, record audio files yourself and set `beat.audio` and `beat.narrationDur`.
