# PiVerse 3D design system

One valley, one camera. Every page of the student app stands somewhere in the same low-poly Nepali valley, and moving between pages moves the camera. The page itself (words, forms, questions) is always ordinary HTML above the canvas, so it stays readable, selectable and reachable by keyboard.

## Colour

| Role | Value | Where |
|---|---|---|
| Powder Blue | `#8DB9F0` | sky, bus stripe, avatars, "current" things |
| Soft Lavender White | `#E9E8F8` / `--snow #EEEDF9` | sheets, cards, snow light |
| Warm Sunset Peach | `#F5B69E` | dawn and evening light, first place's card is its warm neighbour |
| Night | `#17205A` | text, main buttons |
| Marigold | `#FFB534` | the one accent: next step, wins |
| Lali | `#D32F37` | bus and roof red, warnings |

Natural colours (brick, clay tile, pine, stone, grass, snow) live in `C` in `client/src/world/kit.ts`. Add a colour there, never in a model.

## Light

Six moods in `valley.ts`: `day`, `dawn`, `golden`, `alpine`, and inside the school `indoors` and `cinema`. A shot names its mood and the change is blended while the camera moves. One sun casts shadows, only over the part of the valley named in the shot's `lit`. A soft blob under every person and vehicle keeps them on the ground.

## What makes it Nepali

Newari brick houses with carved windows, a pagoda, a stupa with prayer flags, a chautari under a pipal tree, a chiya pasal, painted local bus with a luggage rack, trekking gateway with prayer wheels, Devanagari signs beside English, and the four guides in their own dress.

## Text and 3D

1. Text never sits straight on the scene unless the scene there is empty sky. Otherwise it stands on a sheet (`Sheet.tsx`) or a card (95% opaque).
2. A shot leaves room for its page with `shift`, not by hiding the scene.
3. Labels that belong to a thing (camps, peaks, signposts) are HTML pinned with `anchor(id)`. `data-keep` keeps a pin whole inside a narrow screen.
4. The app's top bar must stay slightly see-through (97%). Under a fully opaque fixed bar Chrome leaves the bottom of the canvas undrawn on scrolling pages.

## Motion

- The camera moves because the student went somewhere. It never drifts while someone reads or answers.
- Rides are the signature moment and can always be skipped; Escape before the bus leaves stays in the village.
- A new medal is announced once. A passed level moves the climber.
- Buttons press to 0.97. No bouncing, no spinning.
- Reduced motion: the camera cuts, the bus does not ride, flags and people hold still.

## Roads and the bus

- `drive.ts` plans a drive from the road itself: slow for a bend before it comes, never faster than the bend allows, brake to a stop. The bus leans, dips and steers from that plan, and its wheels turn by the distance it covers.
- Each place has its own road, the short way there. The camera's shots for each road are in `film.ts`.
- `film.check.ts` runs every film, wide and on a phone. It fails if the bus jumps, the camera jolts or enters a building, or a building hides the bus for longer than half a second. A new building near a road belongs in `SOLID`.

## Place signs

Every place in the village has its own sign (`PlaceSign.tsx`): a wooden board for the tea shop, an enamel plate for the office, a red ribbon for the medals, a newspaper for the leaderboard, a bus plate for the driver, an arrow for the way out. They are always visible, and `pin()` in `valley.ts` moves two signs apart before they can cover each other.

Choosing between the school and the mountain is a crossroads with two arms, not two cards (`Destinations.tsx`).

## The Training Centre

One building, walked through. The page changes, the place does not.

| Page | Where the student stands | What the page is made of |
|---|---|---|
| Grades | The courtyard | A sign on the steps of each classroom |
| Subjects | The classroom | Books on a shelf, from the real subjects |
| Chapters | The map on the classroom wall | A trail, the guide standing at the next chapter |
| One chapter | The hall | Three doors: Videos, Concepts, Techniques |
| Videos | The school cinema | Curtains, and tickets for the videos |
| Concepts | The library | A notebook |
| Techniques | The workshop | A rack, one tool on the bench at a time |

- The inside (`school.ts`) stands far below the valley. The outdoors is not drawn while the student is in, so these are the cheapest views in the app.
- The camera walks through doorways, never through walls (`school.check.ts`).
- The guide (`Guide.tsx`) says one thing, about this student's own progress, and only when there is something to say.
- Colours: Videos dusk blue, Concepts leaf green, Techniques wood brown, the same on doors, tabs and signs.

## Phones

Each shot has a `tall` version: its own angle, width to fit, and place on the screen. Sheets come up from the bottom, pins are at least 44 px high, everything works by tap.

## The light version

The drawn pages from before are the fallback, not a copy: the same routes, components and data without the canvas. See the implementation plan for when it is used. A student can choose it in the office (Automatic / 3D village / Light).
