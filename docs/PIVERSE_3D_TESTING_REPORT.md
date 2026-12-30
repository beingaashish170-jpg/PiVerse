# PiVerse 3D testing report

30 December 2026. Everything below was run on this code, in a cloud container with 4 processor cores and **no graphics chip**. Nothing was tried on a real phone or on a real graphics chip.

## Automatic checks

| Check | Result |
|---|---|
| Server tests (`vitest`, real PostgreSQL) | 169 of 169, 16 files, including the new progress endpoint |
| Client self-checks (`npm test`) | all pass |
| Type check: client, admin, server | clean |
| ESLint: client, admin, server | clean |
| Production builds: client, admin, server | pass |

## In a real browser (Chromium), production build, light version

| Suite | Result | Covers |
|---|---|---|
| `e2e/journeys.mjs` | 63 of 63 | Student: village, bus, both destinations, mountain, camp, level, pass and fail, XP once, next level opens, leaderboard, back; Training Centre end to end; returning to an unfinished attempt; slow and failing network; phones, tablet, sideways. Admin: chapters, videos, levels, live previews, who may publish |
| `e2e/auth-flow.py` | 28 of 28 | Sign-up with email code, log-in, three tabs at once, log out everywhere, forgotten password, photo |
| `e2e/landing-deck.py` | 59 of 59 | Intro, all six stops, keys, wheel, drag, sizes from phone to 1440 px |

## The same journeys inside the 3D valley

`E2E_WORLD=3d node e2e/journeys.mjs`, with the valley drawn by the processor: **63 of 63**.

In this mode the waits are four times longer, and three waits that belong only to the drawn bus scene are skipped. The landing, log-in, sign-up and forgotten-password pages were looked at in 3D on screenshots, not run through their suites in 3D.

Looked at on screenshots in 3D at 1366 × 768 and 390 × 844: landing (six stops), log-in, sign-up, village, bus counter, ride, gateway, mountain, camp, level, leaderboard, Training Centre (all four depths), tea shop, medal shop, office; the village with reduced motion; a playing video.

## Numbers

Measured with `renderer.info`, one lap of the world, reduced motion:

| Page | Laptop: draw calls / triangles | Phone |
|---|---|---|
| Village | 112 / 245,000 | 100 / 200,000 |
| Gateway | 38 / 207,000 | 33 / 161,000 |
| Mountain | 49 / 208,000 | 46 / 167,000 |
| Training Centre | 50 / 205,000 | 43 / 162,000 |
| Leaderboard | 50 / 205,000 | 43 / 163,000 |
| Budget | 300 / 750,000 | 150 / 300,000 |

- Memory: after one lap and after three laps on the phone size, 107 geometries and 17 textures both times. Nothing piles up.
- Village ready after 2.9 s (phone size) and 3.9 s (laptop size), development build, processor drawing, both running at once.
- JavaScript, compressed, production build: 118 kB to open the app (193 kB on `main`, everything in one file) and 170 kB for three.js and the valley, fetched only when 3D is used.
- **Frame rate was not measured**, because processor drawing says nothing about a phone's graphics chip.

## Found and fixed while testing

- The landing intro had no height, so its video did not show.
- A browser without a graphics chip tried the 3D village and crawled. It now gets the light pages.
- The bottom 64 px of the canvas stayed empty on scrolling pages (a Chrome optimisation under opaque fixed bars).
- The admin preview could ask for a height of 0 ÷ 0 for a moment (an older warning, seen once).
- The valley could give up in the middle of a ride. It now waits for the ride to end.
- After a new release, a tab left open could not fetch its pages. It now reloads itself once.

## Known limits

- Try it on two or three ordinary Android phones before release: frame rate, heat and battery.
- `auth-flow.py` failed once in six runs, in its "three tabs refresh at once" step, while another suite kept the processor busy. That step passed the other five times. The session code was not touched.
- On a phone the pins of the highest camps on a 15-camp mountain sit close together; the current camp stays on top.
- Safari and Firefox were not tested.
