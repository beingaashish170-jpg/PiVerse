# PIVERSE landing — design record

Written from the landing page (`src/pages/LandingPage.tsx`, `src/world/take.ts`, `story.ts`, `counter.ts`, `src/styles/valley.css`) and its flat version for devices without 3D (`src/pages/LandingPage.tsx`, `src/components/landingpage/deck/`, `src/styles/deck.css`). Brand source: "Round 11 · All in One — Piverse, the whole brand".

## World (3D, the normal case)
One camera and one valley, never a cut: the opening story, the six stops, the ticket counter, the bus and the village are the same scene. `docs/ONE_TAKE_SEQUENCE.md` has every beat.
- No header and no cards. The logo is a signboard on the village gate. Log in and Start learning sit at the bottom right, the stop controls at the bottom left (stacked on phones).
- Words lie straight on the scene. Where the picture is busy, a soft tint of the sky or room colour (`--air`) keeps them readable; never a panel, border or blur.
- Each stop has its own light: dawn, lamplight in the library, clear day, meadow, night, sunrise. Nothing glows except lamps, stars and the path of light.
- Moves between stops follow one fixed path (`deckAt`), and the same path is what `take.check.ts` tests against walls, ground and jolts.
- The book, the tree and the stars carry live page content: real HTML or anchors on 3D points, so it stays selectable, translatable and readable by screen readers.
- Sign in and sign up share the counter. On wide screens and sideways phones the form stands beside it, on upright phones below it.
- The four characters are who the student is, not guides. They are named only by their dress (`studentIds.ts`). The guide is always someone else: PI Daju or PI Didi.

## World (flat, without 3D)
One Himalayan morning that the visitor walks through. A single persistent stage (sky, sun, stars, three ridge layers) sits behind six full-screen stops. Moving between stops pans the camera across the range: far ridges move slowly, near ones fast, and the sun travels from stop to stop. The night stop (board exams) shows stars and a moon; the summit stop ends with the sun behind the emblem.

| # | Stop | Job | Tagline |
|---|------|-----|---------|
| 1 | Dawn | Offer in three seconds: NEB + CDC stamps, emblem lands with a "click"; one platform for all of Nepal: a map in Himal, Pahad and Terai belts with a student standing in each part. | Where it all clicks. / रट्ने होइन, बुझ्ने। |
| 2 | Your syllabus | Grades 6–12 as peaks that grow taller; the syllabus is an open book (left page the grade, right page its subjects) whose page turns forward or back with the grade; one page on phones; never scrolls; Grade 10 open | — |
| 3 | The mountain | A chapter is a mountain: Tenzing treks past four level camps (five steps tick at each) to the boss test (70%) | — |
| 4 | Bujhne | Ratne vs bujhne; Try it → See it → Get it while solving height & distance (60°) | Click bhayo? Bhayo! |
| 5 | Board exams | SEE as a constellation of the five compulsory subjects; NEB 11–12 and BLE 8 coming soon | — |
| 6 | Summit | Sign up / log in, one centred column; the four students cheer | Top of the world. Top of the class. |

Four students in traditional dress carry the story across the stops (`illustrations/Students.tsx`): Gurung, Bahun, Newar and Madhesi (Mithila, from the Terai). They are shown through dress; sign-up names the dress, never the community.

The Nepal map (`deck/nepalMap.ts`) is generated from the 77-district map (geoJSON-Nepal, MIT) grouped into the official ecological belts, with the 2020 Limpiyadhura–Lipulekh–Kalapani area added; it is approximate at this scale.

## Tokens
- Colour: Himal Night `#17205A` (text, primary chrome), Lavender Snow `#EEEDF9` (surfaces), Alpenglow `#FFB534` (sun, primary action, highlight), Powder Sky `#8DB9F0`, Peach Light `#F5B69E` (lit faces), Lali `#D32F37` (boss flag only), Noir `#0D0F1A` (night sky).
- Type: Space Grotesk (display), Plus Jakarta Sans (body), Mukta (Nepali).
- Logo: official emblem PNG `/images/PiVerseLogo.png`; never redrawn.

## Motion
- Flat version: each stop is a printed pamphlet (tri-fold creases, faint fibres, a paper colour per stop; the night stop is navy). A move blows the top sheet away (lift, a gust that accelerates it off with growing tilt, its face turning in the wind; 860 ms) while the next sails in from the other side and rocks to rest, each wobble smaller (980 ms, 90 ms behind). `deck/pamphlet.ts`, Web Animations: a new move sends a landing sheet off from wherever it is. A drag picks the top sheet up under the finger; thrown far or fast enough it flies, otherwise it settles back. The range behind pans with the move (sky cross-faded by opacity). Reduced motion: no flight, the new sheet fades in.
- Entrances: each stop has one lead, its headline, whose words rise out of a mask (`Words.tsx`, gaps shrink by √i). Supporting parts use `.dk-in` with `--d`; decoration only fades. Content is visible by default (fill: backwards); a stop that leaves fades as a whole.
- The trek fits inside the stop's hold (one loop ≈ 9.8 s of 13 s), so autoplay always shows the summit.
- One value, `pos` (fractional stop), drives the track and the stage. A critically damped spring (k 95, ζ 0.92) settles it; a drag tracks 1:1 with ×0.3 rubber band at the ends.
- Advance on 22% of a screen or a flick over 0.7 screens/s; gestures shorter than 40 ms carry no velocity.
- Wheel: one stop per gesture (threshold 40, 220 ms quiet). Keys: ←/→, PageUp/PageDown, Home/End.
- Autoplay: CSS fill on the active rail; pauses 7 s after any interaction, when the tab is hidden, on the last stop, and via the pause button. Never runs during the intro.
- Reduced motion: no intro, autoplay off, stops jump instead of gliding.

## Layout
- Desktop: copy left, the stop's object right. Flat version: next-stop card bottom-left, controls bottom-right.
- Phone and portrait tablet (`max-width: 760px`, or `≤1024px` portrait): stacked copy, dots instead of named stops, sun repositioned per stop so it never sits behind headings, deeper parallax.
- `100dvh`, safe-area insets, no page scroll.

## Copy rule
Each line is said once on the page: "Ratne haina, bujhne" and "Click bhayo? Bhayo!" belong to stop 4; "Grade 10 SEE · open now" is said on stop 1 (and as data in the book).

## Truth rules
Only Grade 10 (SEE) compulsory subjects are marked open. Everything else says Coming soon. No prices, user counts or testimonials. Curriculum facts come from `src/data/curriculum.ts`; CDC and NEB are linked as sources.
