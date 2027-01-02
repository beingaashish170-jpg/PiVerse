# PiVerse 3D assets

**The mountain, the people, the bus and the larger buildings are made in Blender** (`blender/`). The rest is code in `client/src/world/`, so nothing else has to be downloaded, licensed or credited, and one change to a colour or a roof reaches every building. The only picture is `admin/public/valley.webp` (141 kB), a still taken from this same valley.

## Making a model

```ts
const m = new Mold();            // collects shapes
m.box(w, h, d, C.brick, x, y, z); // a shape, a colour from C, its place
scene.add(m.mesh(M.flat));        // one mesh, one draw call
```

- Units are metres. A person is about 1.7 high, a door 2.2, the bus 8 long.
- Put things on the ground with `ground(x, z)`; it is the same function the terrain is built from, so nothing floats.
- Repeated things (trees, rocks, flowers) go through `many()`, one instanced mesh each.
- Colour lives in the vertices, so a whole house shares one material.
- Signs are drawn to a small canvas by `board()`, in the app's own fonts, English and Nepali.
- Random placement uses the seeded `rnd()`: the valley is the same on every device.

## The mountain

`client/public/models/mountain.glb` (1.3 MB, about 117,000 triangles) is cut from the Blender scene `PiVerse_Mountain_Test.blend`. Every subject climbs the same one; `peaks.ts` loads it once per visit and puts the camps on it.

- It is in the valley's metres, y up, with its middle at `AT.mountain`. Its edge is fitted to `ground()`: if the land near it changes, it has to be exported again.
- The ground mesh carries two lists: `trail` (x, y, z every 1.5 m) and `spots` (the points where a camp may stand). `mountain.check.ts` tests them.
- A phone draws about 87,000 of its triangles: no grass or flowers, and every second tree and rock.
- Materials are found by name: `MAT_Props` is tucked under the camps, `MAT_Water` takes the valley's moving water.
- If the file does not load, the pages draw their own scenery, as they do without 3D.

## The town and the training rooms

| Blender source | Run with | Gives | Used by |
|---|---|---|---|
| `blender/places/town.py` (`town.blend`) | `blender -b -P blender/places/town.py` | `town.glb`, and `town_lite.glb` for phones: tea shop, medal shop, office, temple, Training Centre, trail gate | `places.ts` |
| `blender/places/training.py` (`training.blend`) | `blender -b -P blender/places/training.py` | `training.glb`: the projector room, the library and the practice room, their light baked into the vertex colours | `rooms.ts` |
| `blender/environment/nature.py` (`nature.blend`) | `blender -b -P blender/environment/nature.py` | `nature.glb`, `nature_lite.glb`: trees, bushes, rocks, flowers, drawn as instances | `nature.ts` |
| `blender/environment/land.py` (`land.blend`) | `blender -b -P blender/environment/land.py` | `land.glb`, `land_lite.glb`: the far range and the larger landforms | `land.ts` |
| `blender/characters/people.py` | `blender -b -P blender/characters/people.py` | `people.glb`; `outfits.glb` (the four students in school and trekking clothes, same skeleton, no clips); the twelve portraits in `public/images/characters/` | `live/cast.ts`, the office |

- `training.glb` is fetched only when somebody goes to the Training Centre.
- `SCREEN`, `LENS`, `STAND` and `SLOTS` in `training.py` and the numbers at the top of `rooms.ts` say where the screen, the lens, the lectern and the shelf places are. Change both or neither.
- The video is the page's own player, laid on the screen; the book's pages are the page's own text, laid on the paper (`inRoom` in `valley.ts`). Nothing is a picture of a player or of a page.
- All three rooms of the Pathshala are open.
- `outfits.glb` is fetched only for a student who wears one, or tries one on in the office. A new outfit needs its look in `people.py` (beside `school()` and `trek()`), `Outfit` in `settle.ts` and the server's `settings` schema.
- `land.py` and `nature.py` read `survey.json`, the heights and places of the coded valley. After changing `ground()`, write it afresh with `blender/environment/survey.ts`.
- After moving anything solid, run `npm run walkmap`, and add it to `SOLID` in `film.ts` if the camera passes near.

## Budgets

| | Draw calls | Triangles |
|---|---|---|
| Phone | 150 | 300,000 |
| Laptop | 300 | 750,000 |

Check with `renderer.info` after adding a place. See the testing report for measured numbers.

## Cleaning up

The camps are rebuilt when their number changes; the old ones go through `drop()`, which frees their geometry and their own materials. The mountain model stays until the valley closes. Closing the valley frees the renderer. Anything you create that is replaced while the app runs must go through `drop()` too.

## Taking the admin still again

Open `/piverse` with the 3D village at 1600 × 1000, hide the interface, save as WebP around quality 78.
