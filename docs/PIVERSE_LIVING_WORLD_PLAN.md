# PiVerse living world: plan

Turning the valley into a place you can walk round, with people who live there. It is built in stages; each one ends finished, connected to the app and tested. Nothing that works today is removed: every place is still an ordinary page with an ordinary link.

## What was there

- One three.js canvas behind the whole app (`client/src/world/valley.ts`); pages say which shot they want with `useScene`.
- Plain three.js, no React Three Fiber. Buildings, people and bus were code; the mountain is a Blender model.
- The one-take bus journeys (`film.ts`, `drive.ts`) are worked out in advance and checked on every road. They stay.
- No physics, no navigation, no walking. The people stood still.

## Choices

| Need | Choice | Why |
|---|---|---|
| Physics | Rapier (`@dimforge/rapier3d-compat`), loaded only when someone starts walking | One library has both a kinematic character controller and a ray-cast vehicle with suspension; runs in Node, so it is tested without a browser. cannon-es has no character controller and is no longer developed |
| Where one can walk | A half-metre grid measured from the models themselves (`live/grid.ts`) | The valley is one sheet of ground with things standing on it. The same grid gives the navigation and the collision shapes, so they can never disagree |
| Routes | A* on that grid, costs for path, grass and road, then straightened | No second wasm module, as a Recast navmesh would need |
| People near each other | Sampled velocities: each looks ahead a few seconds and takes the step that hits nobody | Small, and never pushes anyone through a wall |
| Rendering | The existing three.js canvas | Moving to React Three Fiber would rewrite everything and add nothing for the player |

Rules that hold throughout: physics shapes are boxes and a height field, never the drawn meshes; nothing per frame goes through React state; the phone budget in the asset guide stands.

## Stages

1. **Living village** (done): the player on foot, people with lives of their own, a physical bus on the ring road, Blender people and a Blender bus, walking into the places.
2. **Nepali architecture kit**: Blender houses, pagodas, stupa, patis and shopfronts in place of the coded buildings, with their interiors: Chiya Pasal, Medal Shop, Office.
3. **Training Centre and Hall of Achievers**: Blender interiors, walked as well as shown.
4. **Land and nature**: terrain, trees, water, terraces and the far range from Blender; the mountain trail walked on foot.
5. **Street life**: microbuses, scooters and bicycles on the same road rules; more street furniture; things to push and pick up.
6. **One student, no guide**: the learning pages still have a guide who speaks; they become the student's own notes.

## Stage 1: where things are

| File in `client/src/world/live/` | What it does |
|---|---|
| `grid.ts`, `walkmap.ts` | The map of where one can walk, the routes on it. **After moving anything in the valley: `npm run walkmap`**; the check fails until then |
| `places.ts` | What people can do and where, and the doors the student can use |
| `people.ts` | The people's days: choosing, walking, giving way, sitting, talking, taking the bus |
| `cast.ts` | Their bodies, from `public/models/people.glb` |
| `village.ts`, `props.ts` | Puts people, bell, prayer wheels and doors on the screen |
| `physics.ts`, `driver.ts` | Ground, walls, student, ball and bus; who steers the bus |
| `explore.ts`, `pad.ts` | The student on foot, their camera, and what the page knows of it |
| `live.check.ts` | Lets minutes go by without a screen: nobody in a wall or under the bus, the bus on its road, the kerb climbed, the ball kicked |

Models are made by scripts: `blender -b -P blender/characters/people.py` and `blender -b -P blender/vehicles/bus.py` write the `.blend` beside them and the GLB in `client/public/models/`.
