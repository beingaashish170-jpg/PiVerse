# PiVerse 3D: how it is built

## Kept as it was

Authentication, roles, API contracts, scoring, unlocking, XP and the database. There is no migration. One read-only endpoint was added: `GET /learn/progress`, which adds up the signed-in student's own rows. The student comes from the session, never from the request.

## Files

| File | Job |
|---|---|
| `client/src/world/stage.ts` | What pages and world say to each other: `useScene`, `useWorld`, `anchor`, the 3D/light choice. No three.js here, so pages import it freely |
| `world/WorldStage.tsx` | The one canvas behind the app; loads three.js and the valley on demand |
| `world/valley.ts` | Renderer, lights, camera, rides, frame loop, clean-up |
| `world/shots.ts` | Where the camera stands on each page, wide and tall |
| `world/land.ts`, `town.ts`, `peaks.ts`, `bus.ts` | Ground and roads, buildings, mountains and medals, the bus |
| `world/live/` | The life of the valley: see `PIVERSE_LIVING_WORLD_PLAN.md` |
| `world/kit.ts` | Colours, materials, the `Mold` that merges shapes into one mesh, signs, easing |
| `styles/valley.css` | Everything that looks different when the valley is on (`html.has-world`, `.in-valley`) |

## Page by page

| Page | Shot | In the valley |
|---|---|---|
| `/` | `deck` | The six stops of the landing are six places; the camera follows the drag |
| `/login`, `/signup`, `/forgot-password` | `stop` | The bus stop. The bus pulls in as sign-up moves on, then drives to the village |
| `/piverse` | `home` | The village: signposts to six places, the bus, Carry on |
| `/piverse/trek` | `gate` | The Himal gateway, with the trek passes |
| `/piverse/climb/:subject` | `mountain` | The subject's mountain, one camp per chapter, flags for real progress |
| `…/camp/:id`, `…/level/:id` | `camp`, `level` | The camp; the climber moves up as levels are passed |
| `/piverse/training` and below | `centre`, `porch`, `room` | The school; the chosen grade's door opens |
| `/piverse/leaderboard` | `board` | The real top three on the three peaks |
| `/piverse/chiya-pasal`, `medals`, `office` | `tea`, `medals`, `office` | The tea shop, the medal shop, the student's own office |
| Admin | none | A still of the valley (`admin/public/valley.webp`); the workflows are unchanged |

## When the light version is used

In Automatic: no WebGL 2, no graphics chip (software drawing), data saver on, under 2 GB of memory, or frames slower than 140 ms after quality was lowered as far as it goes. That last choice holds for the visit. Never in the middle of a ride. "3D village" in the office overrides the automatic choice wherever WebGL 2 works.

## Adding a place

1. Build it in `town.ts` (or a file beside it) with a `Mold`, at a spot named in `AT` (`land.ts`).
2. Add its name to `Shot` in `stage.ts` and its view to `SHOTS` in `shots.ts`, with a `tall` version.
3. In the page: `useScene({ shot: 'name' })`, and put the words in a `Sheet`.
4. Keep the page complete when `useWorld()` is false.

## Left alone

`client/src/pages/DashboardPage.tsx` and the mock learning API are no longer reached from any route. They were not part of this work, so they were not deleted.
