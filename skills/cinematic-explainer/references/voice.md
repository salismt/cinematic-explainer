# Voice

Captions are read in a glance. Narration is heard once. They do different jobs, so write them separately.

## Captions

- At most 2 lines (about 84 characters each) and 28 words. Use `\n` to choose the break. `validate.mjs` rejects longer ones.
- Short, declarative, present tense. One idea. "The pulses enter a strand of glass thinner than a hair."
- No jargon. If a term is needed, the narration defines it; the caption uses the plain version.
- Beat 2's caption restates the equation in words. The equation (`beat.equation`) sits above it in amber serif italic: `t = d · n / c`, with `_{in}` for subscripts and `^{n}` for superscripts.
- `void-type` captions are statements set large: under 12 words reads best.

## Narration

- Written for the ear, at about 150 words per minute. A beat's narration is one to four sentences; past 120 words the beat drags.
- Speak numbers as words: "two hundred and four kilometres", "one point four seven". `say` and Claude's voice both read words more reliably than digits and units.
- Define every term the first time it appears, in one clause: "the refractive index, how much glass slows light".
- Address the viewer as "you". Use contractions. No rhetorical questions in a row, no "imagine", no "in today's world".
- Give scale through physical comparisons: "light covers four metres in that time", "slowed down two hundred million times".
- A held silence is allowed: give the beat a `minDur` longer than its narration.

## Voice character

`brief.voice` holds the owner's description of the narrator, in their words. Turn it into three things: how the script is written, which voices speak it, and how fast.

**Register (how the script is written).** Pick the closest one and keep to it in every beat:

| Character | Writing |
|---|---|
| Calm documentary narrator (the default) | Describes each place in the third person and says "you" mainly at the turn. Sentences are long, with a held silence before the big number. No jokes. |
| Friendly guide | "You" and "we" throughout, contractions, at most one light aside per scene. |
| Precise engineer | Names each term and defines it, states exact figures, uses short sentences. Still speaks numbers as words. |
| Storyteller | Follows one invented character through the places in the present tense, then gives the character's place to the viewer at the turn. |

**Voices (who speaks it).** Two voices are needed: Claude's voice for signed-in artifact viewers (`voice.tts`) and a macOS voice for the files, the MP4 and everyone else (`voice.say`). Pick both to match the character, and tell the owner they will not sound the same.

- `voice.tts`: `buttery`, `airy`, `glassy` or `rounded`. Do not describe them from memory. Build a draft, open it signed in, and let the owner pick by ear.
- `voice.say`: list the installed voices with `node scripts/narrate.mjs storyboard.json --list-voices`. English voices that suit narration include Samantha (US, female, the default), Daniel (UK, male), Moira (Irish, female), Karen (Australian, female) and Rishi (Indian English, male). Avoid the novelty voices (Bells, Bubbles, Jester and the like). The Eloquence voices (Eddy, Flo, Reed, Rocko, Sandy, Shelley) sound robotic. Premium and Enhanced voices sound far more natural. The owner downloads them in System Settings > Accessibility > Spoken Content; that is a system setting, so ask the owner to do it rather than doing it yourself.

**Pace.**

| Pace | `voice.sayRate` (words a minute) | `voice.rate` (Claude's voice) |
|---|---|---|
| Slow and deliberate | 150 | .9 |
| Normal (the default) | 165 | 1 |
| Brisk | 185 | 1.1 |

A faster pace makes the film shorter. Run `narrate.mjs` again after changing the pace, and check the length against `brief.duration`.

## Numbers and sources

- Every beat whose caption, narration, equation or sub contains a digit must list `sources: ["id"]`, and each id must exist in `sources[]` with a `claim` and a `cite` or `url`. `validate.mjs` enforces this.
- Spelled-out numbers in narration still need the source; the validator only sees digits, but the rule is yours to keep.
- A source is the primary one where possible: a standards body, the original paper, an official statistics office, the company's own published figure. Not a blog that quotes it.
- Round honestly and say "about". If a figure is an estimate, the narration says so.
- `chart2d` data are numbers in the film: cite them on that scene's beats.

## Honesty

Say it once, in the narration, when any of these is true:

- the counter is a composite or illustrative rather than measured,
- distances, sizes or times are compressed for the shot,
- a scene simplifies the real mechanism,
- the film touches money, health or law. Then add a plain "this is not advice" line in the closing scene's narration.

Draw no real brand, logo, product UI, person or face. Invent app names (`Ledger`), chip markings and company names. Real names appear only in `sources[]`.

## Checklist before narrating

- [ ] `validate.mjs` reports 0 errors.
- [ ] Every beat 2 explains its beat 1.
- [ ] The counter only moves forward and lands on the number the closing scene states.
- [ ] The second-to-last scene says "you" and puts the viewer inside the subject.
- [ ] The last line gives the ratio back to the unit.
- [ ] Each number in the narration is spoken as words and has a source.
- [ ] Nothing illustrative is presented as measured.
- [ ] No real brand or face is on screen.

## The question format

- Captions are subtitles (`look.preset: "diorama"`): one line, under 14 words, saying the beat's point. The narration carries the detail.
- The words on screen are labels: a callout names a part in one or two words, a `stat` gives one number with its source, a `chip` states one fact. Write them as short noun phrases in sentence case; the overlays set them in capitals.
- The narrator moves faster and keeps going: 170 to 200 words a minute (`voice.sayRate`), short sentences, one idea per beat. Ask the hook question once, out loud and in the headline, and answer it in the last scene in the same words.
- Every mechanism names its price in plain words ("the catch is the cold"). That line is what keeps the film honest.
