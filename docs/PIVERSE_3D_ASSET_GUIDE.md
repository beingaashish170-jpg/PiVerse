# PiVerse 3D assets

**There are no model files.** Every model is code in `client/src/world/`, so nothing has to be downloaded, licensed or credited, and one change to a colour or a roof reaches every building. The only picture is `admin/public/valley.webp` (141 kB), a still taken from this same valley.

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

## Budgets

| | Draw calls | Triangles |
|---|---|---|
| Phone | 150 | 300,000 |
| Laptop | 300 | 750,000 |

Check with `renderer.info` after adding a place. See the testing report for measured numbers.

## Cleaning up

A mountain is rebuilt per subject; the old one goes through `drop()`, which frees its geometry and its own materials. Closing the valley frees the renderer. Anything you create that is replaced while the app runs must go through `drop()` too.

## Taking the admin still again

Open `/piverse` with the 3D village at 1600 × 1000, hide the interface, save as WebP around quality 78.
