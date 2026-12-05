# Story: the question format

Set `"format": "question"` in the storyboard. Use it when the content answers a puzzle: why something works, how it does more with less, why the obvious alternative loses. The journey format (`story.md`) follows a thing through places. This format follows an argument through mechanisms.

## The formula

1. **The hook.** Open on one object, state two or three facts that make the puzzle look easy, then ask the question. Put it on screen with a `headline` overlay, with the key words in the accent colour: `"Where does the *extra heat* come from?"`. The validator warns when the opening scene asks no question.
2. **Mechanisms, one per scene.** Two to four scenes, each about one way the subject works. Each scene does the same four things, in this order and across 3 to 6 short beats:
   - **show it**: the object, opened up or simplified, with callouts on its parts;
   - **compare it** to something at home (a sponge wrung out, a bucket chain, a queue at a counter), as props in the same space;
   - **one number**, as a `stat` overlay, with whose figure it is underneath;
   - **its price**: what the mechanism costs, and who pays. The price sets up the next mechanism.
3. **The counter-case.** A fair point for the other side: someone who matched it once, or a test it lost. It shows the film is not a sales pitch.
4. **The answer.** One sentence that answers the hook. It is `brief.message`.
5. **The callback.** Return to the opening object and show the one thing that has not changed. The validator warns when the closing scene does not use the opening scene's archetype.

There is no unit, no running counter and no turn to "you". Set `counter` only if a quantity truly accumulates.

## Pace

- A new picture every 3 to 6 seconds: short beats (`minDur` 3 to 5) and up to 6 beats in a scene. Move the camera between beats with diorama `shots` instead of cutting to a new scene.
- The narration carries the argument: one sentence per beat, a little faster than the journey format, about 170 to 200 words a minute (`voice.sayRate`). Measured on `examples/question.storyboard.json` after `narrate.mjs` at 190 wpm: 18 beats average 4.4 s (3.0 to 7.9 s), 85 s in all, and about a third of that is pause between lines (each beat adds 1.2 s after its line, and `minDur` 3 holds very short lines). Before narration, the validator estimates at 150 wpm, so its length is about a fifth too long for a fast narrator.
- Words on screen are labels, numbers and sources, not the narration. Use `look.preset: "diorama"`, which sets subtitle captions; keep each caption to one line.

## From duration to scenes

| Target | Scenes | Shape |
|---|---|---|
| 60 to 90 s | 4 to 5 | hook, 2 mechanisms, answer |
| 2 to 4 min | 6 to 8 | hook, 3 mechanisms, counter-case, answer |
| 4 to 7 min | 8 to 12 | hook, 4 mechanisms (some with two scenes), counter-case, answer |

## The beat sheet (checkpoint 1)

```
format: question   theme: warm product-render diorama, orange marks heat   duration: 90 s
message: a heat pump moves heat rather than making it, so each unit of electricity buys several
hook        diorama   heater: 1 unit in, 1 out | heat pump appears; headline "Where does the extra heat come from?"
mechanism   diorama   outdoor coil soaks up heat | compressor squeezes it hot | indoor coil lets it go ("moved, not made")
number      diorama   stat 3× heat per unit of electricity | chip: typical COP 1.5 to 4
price       chart2d   colder air, harder work | marker slides down the curve: below about 35 °F, keep a backup
answer      diorama   back to the two heaters: makes heat / moves heat | card: what your bill pays for
```

Check that every mechanism has a number and a price, that the answer is `brief.message`, and that the last scene shows the first object again.

`examples/question.storyboard.json` is this film.
