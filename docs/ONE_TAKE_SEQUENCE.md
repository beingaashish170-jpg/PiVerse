# The one take: opening story to the summit

One camera, one world, no cuts. All of it runs in the canvas behind the pages (`client/src/world`): camera paths in `take.ts`, the story in `story.ts`, the tree and stars in `sights.ts`, the counter in `counter.ts`. `take.check.ts` walks both paths, wide and tall, and fails on a wall, the ground or a jolt. Places are in metres (+z south, -z north).

| # | Beat | Where | Camera | Light | Seconds |
|---|---|---|---|---|---|
| 0 | A schoolboy in uniform walks alone, exam paper in hand | approach road, s 38 to 49 | wide and low from the south side, easing in | `gloom`: short grey haze hides the valley | 0-7 |
| 1 | Slows, looks at the paper, stops | s 49 | drifts to a medium three-quarter view | gloom | 7-11 |
| 2 | "किन भगवान्, किन? …" | same | slow push to chest height | gloom | 11-18 |
| 3 | Looks at the paper again: "म के गरूँ अब? …" | same | settles over the paper | gloom | 18-24 |
| 4 | Light comes down, he looks up | beam on the road ahead | pulls back and tilts with the beam | gloom to dawn, haze opens | 24-29 |
| 5 | The path of light lights up; he follows, then runs | road, bridge, s 49 to 84 | behind him, over the shoulder, across the bridge | dawn | 29-38 |
| 6 | Main gate with the PiVerse signboard | gate, s 86 | holds the sign, then cranes over its roof | dawn | 38-43 |
| 7 | The valley opens, text settles into the sky | slide 1 | lands exactly on stop 1 of the deck | dawn | 43-46 |

The times above are the first plan; the built keys are `STORY` and `BEAT` in `take.ts`, and the whole story takes about 50 seconds so that both lines can be read. Skip and Escape fly on to slide 1 from wherever the camera is; reduced motion starts there. A second visit in the same session starts there too.

The Nepali lines are spoken by the student and shown as subtitles. Every spoken line of the app is in `client/src/features/sound/lines.json`; `sound/speak.py` makes the recordings in `client/public/audio/voice/` from it (its first lines say what it needs). After changing or adding a line, run it with that line's name. A better recording can simply replace a file, under the same name.

## The deck (one path, `take.ts`)

| Stop | Place | On the way there |
|---|---|---|
| 1 Where it all clicks | wide shot over the gate to the mountain | end of the story |
| 2 Your syllabus | library south of the river, before the open book | down to the porch, in through the front door, up the nave |
| 3 Every chapter is a mountain | the Blender mountain | low over the book and under the ceiling, out through the garden door, across the village |
| 4 Ratne haina, bujhne | pipal tree on the meadow below the mountain | down to the meadow |
| 5 One star at a time | the night sky above the tree | the camera tilts up; the stars come out |
| 6 Top of the world | the highest peak above the mist | through the sky to sunrise |

A stop's words wait until the camera is there, however long the flight takes (`NEAR` in `Deck.tsx`, `data-flying` in `valley.css`). Whatever a slide shows needs an entrance animation for that; something without one is visible during the flight.

## Sign-in

`/login` and `/signup` stand at the ticket counter (`stop`). The camera flies there from any stop. In sign-up the four characters stand in line: tap one and they step forward, drag or use the buttons to turn them. After the server has said yes, the student walks up to the window, the clerk hands over a paper ticket with the student's own name and class, and the bus leaves for the village on Board the bus, or by itself after 6.5 seconds when logging in.

## Angle of elevation, checked

Eye 1.5 m above the ground, 6 m from the trunk. Treetop 6 x √3 = 10.39 m above the eye. tan θ = 10.39 / 6, so θ = 60°.
The tree is modelled 11.89 m high for exactly this, and `world/take.check.ts` checks the sum.
