# PiVerse 3D testing report

31 December 2026, for the bus, village and Training Centre update. Everything below was run on this code, in a cloud container with 4 processor cores and **no graphics chip**. Nothing was tried on a real phone or on a real graphics chip.

## Automatic checks

| Check | Result |
|---|---|
| Server tests (`vitest`, real PostgreSQL) | 169 of 169, 16 files |
| Client self-checks (`npm test`), now with the bus drives, every camera film and the school's doorways | all pass |
| Admin content check | pass |
| Type check: client, admin, server | clean |
| ESLint: client, admin, server | clean |
| Production builds: client, admin, server | pass |

## In a real browser (Chromium)

| Suite | Result | Covers |
|---|---|---|
| `e2e/journeys.mjs`, light version, production build | 67 of 67 | Student: village, crossroads, mountain, camp, level, pass and fail, XP once, leaderboard; Training Centre from courtyard to finished chapter; slow and failing network; phones, tablet, sideways. Admin: chapters, videos, levels, previews, who may publish |
| The same with `E2E_WORLD=3d` | 67 of 67, see the note below | The same journeys inside the 3D valley |
| `e2e/rides.mjs`, 3D, 800 × 520 | 35 of 35 | Bus rides from log-in to every place and back, Back button, walking into a classroom, reduced motion |
| The same with `E2E_PHONE=1` | 35 of 35 | Phone size |
| `e2e/auth-flow.py` | 28 of 28 | Sign-up with email code, log-in, three tabs at once, log out everywhere, forgotten password, photo |
| `e2e/landing-deck.py` | 59 of 59 | Intro, all six stops, keys, wheel, drag, sizes from phone to 1440 px |

Looked at on screenshots in 3D at 1366 × 768 and 390 × 844: village, courtyard, classroom, subject map, chapter hall, cinema, library, workshop. The village also at 320 × 568. The rides home to and from the Training Centre, mountain, leaderboard, tea shop, medal shop and office were looked at as film strips on a wide screen.

## Numbers

Measured with `renderer.info`, three laps of the world, reduced motion. Draw calls / triangles:

| Page | Laptop | Phone |
|---|---|---|
| Village (the heaviest view) | 145 / 306,000 | 121 / 250,000 |
| Inside the school | 9 to 23 / 41,000 to 77,000 | the same range |
| Budget | 300 / 750,000 | 150 / 300,000 |

- Memory stays flat over three laps: 124 to 161 geometries. Nothing piles up.
- **Frame rate was not measured**, because processor drawing says nothing about a phone's graphics chip.

## Found and fixed while testing

- On the way home a roof hid the bus. The roads were filmed again, and `film.check.ts` now fails if that comes back.
- The guide's bubble ran off the right edge of a phone when the next chapter had a long name.
- On phones the way out sat on the medal shop's sign.
- After finishing a chapter, a small move of the mouse replaced “You’re prepared!” with the name of a room.
- Going back while a book was opening still pulled the student into the subject.

## Known limits

- Try it on two or three ordinary Android phones before release: frame rate, heat and battery.
- On a phone the pins of the highest camps on a 15-camp mountain sit close together; the current camp stays on top.
- One 3D journeys run out of five stopped in the mountain quiz, waiting for the result of a failed level. The cause was not found. The same step then passed nine times in a row under load. That quiz code did not change in this update.
- Safari and Firefox were not tested.
