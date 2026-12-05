# Story

This is the **journey** format, the default (`"format": "journey"`). For content that answers a puzzle (why something works, how it does more with less), use the **question** format in `story-question.md`. Each format is a reference doc plus a rules file in `scripts/formats/`; to add one, write both and import the rules in `scripts/lib.mjs`.

## The formula

1. **A unit the audience can feel.** A blink, a heartbeat, a cup of coffee, a commute, a lifetime, a grain of sand. Open on it and promise that everything in the film fits inside it, or adds up to it.
2. **Places in causal order.** Four to seven physical places the subject passes through, one place per scene, each one the cause of the next. The film travels in a line through them. Every place gets a HUD label in capitals: `DATA CENTRE  ·  SWITCH ROOM`.
3. **Two beats per place, always in the same order.** Beat 1 shows what happens here, in plain words. Beat 2 gives the one law, number or equation that explains it, in amber above the caption. A place can have one beat if it is a pure transition, or three if it truly needs them. More than three means two places.
4. **One running counter.** A clock, a distance, a year or a total that only moves forward across the scenes and lands on the final number in the last scene. It is the spine that makes separate places one journey.
5. **The turn.** The second-to-last scene turns the subject back on the viewer: their phone, their desk, their bill, their body. The viewer was inside the system all along.
6. **The ending.** Return to the opening frame and the unit, and give the ratio: "the whole trip fits inside one heartbeat about eight times".

## Choosing the unit and counter

| Counter format | Use when | Example unit |
|---|---|---|
| `clock` (`T + 0.000 000 005 s`) | something fast happens in steps | a blink, a heartbeat |
| `duration` (`3.2 ms`, `4.0 h`, `2.10 days`) | time spans grow by orders of magnitude | a day, a lifetime |
| `year` | a history | a generation |
| `number` (with `prefix`, `suffix`, `decimals`) | a quantity accumulates: money, people, tonnes | a pay cheque, a city |
| `none` | the subject is an argument with no measure | still pick a unit for the open and close |

Set `counterTo` on the beats where the counter moves. It eases from its previous value to `counterTo` across the beat. `counterText` replaces the number with text for that beat (for example `T − 9 h` for a scene set the night before).

## Four content shapes

**A process** (how a message travels, how bread is made, how a vaccine is approved). Places are the stations in order. The counter is elapsed time. The turn is the viewer starting or receiving the process. This is the formula's native shape.

**A history or timeline.** Places are the moments, in date order, each as a physical place of its era (a lab, a factory floor, a city at night). The counter is the year. Beat 2 is the number that changed at that moment. The turn is the present day on the viewer's table. `chart2d` timeline works as a recap scene, not as the whole film.

**An argument or essay.** Turn each premise into a place where it is visibly true: "attention is scarce" becomes a hall of screens; "small causes compound" becomes a field of particles clustering. The counter is the thing at stake, accumulating. Beat 2 states the premise as a law or number. The turn asks what it means for the viewer. If a premise has no honest physical image, use `void-type` for it rather than a misleading picture.

**A data report.** Places are where the data comes from (the warehouse, the network, the city), not the charts. Put the numbers into the places (`slabs` for queues and rankings, `city` for many units, `field` for populations) and keep `chart2d` for at most two scenes where a real chart is clearer. The counter is the headline total. The turn is the viewer's share of it.

## The key message

`brief.message` is the sentence the viewer should leave with. The film is built backwards from it:

- The closing scene says it, in the words of the unit: "Lose the laptop. Keep the hour."
- Every place earns the closing line. For each scene, ask whether the viewer would still understand the message without it. If the answer is yes, cut the scene.
- The turn shows why the message matters to this audience in particular (`brief.audience`).
- If the source content does not support the message, tell the owner before writing the script. Do not bend the facts to fit it.

## From duration to scenes

A scene with two narrated beats runs 20 to 30 seconds. Plan from `brief.duration`:

| Target | Scenes | Shape |
|---|---|---|
| 60 to 90 s | 4 | open, 2 places, close; one beat per place if needed |
| 2 to 3 min | 6 to 7 | open, 4 to 5 places including the turn, close |
| 3 to 5 min | 8 to 9 | open, 6 to 7 places, close |
| 5 to 8 min | 10 | the most the formula holds; past this, make two films |

The real length comes from the recorded narration. After `narrate.mjs` runs, `validate.mjs` warns when the film is more than 20% away from `brief.duration`. If the owner called the duration a hard limit, cut words before cutting scenes.

## References

When `brief.references` lists a film, video, artifact or page, study it for pacing (seconds per beat, the length of silences), shot choices, colour and tone. Write down what you take from each one. A Claude artifact link can be read with the artifacts `read_artifact` tool. You cannot watch a video, so ask the owner what they like about it. Never copy code, script text or a distinctive design. Name each reference in the beat sheet so the owner can see what it changed.

## The beat sheet (checkpoint 1)

Before writing captions, show the owner the brief and then one line per beat:

```
theme: night infrastructure, amber hero   audience: curious non-engineers   duration: 120 s
message: your words cross half the planet inside one heartbeat
voice: calm documentary narrator, Samantha / buttery, normal pace
unit: a heartbeat (0.8 s)   counter: clock, 0 → 0.098 s   accent: amber
1 open      void-type   "A heartbeat lasts under a second."          | "Your message crosses half the planet inside one."
2 room      hall        switches decide where it goes                | v = c/n: light in glass, 204 km per ms
3 optic     macro       a laser blinks the words into light          | the pulse enters the fibre
4 ocean     network     cables on the sea floor carry it             | t = d·n/c ≈ a tenth of a second
5 phone     tabletop    you do this many times a day                 | your words light up a screen abroad
6 close     void-type   your heart has not finished its beat         | it fits inside one beat about eight times
```

Check that each beat-2 explains its beat-1, that the counter only moves forward, that the turn names the viewer, and that the last line delivers `brief.message`.
