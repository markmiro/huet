# Viewing light: what the room, the page and the eye do to contrast

A color on a screen never reaches the eye alone. The room reflects off the glass, and the eye scatters the rest of the page and the room over whatever you look at. That extra light lands on a detail and on its background alike, so the difference between them shrinks.

`huet/viewing` models how much, and what colors undo it. This page gives the reasoning, the equations and their sources, how big each effect is, and what it means for Huet.

- **Try it:** `pnpm dev`, then <http://localhost:8731/viewing-light>.
- **Code:** [`packages/huet/src/viewing`](../packages/huet/src/viewing/index.ts).
- **Status:** experimental and opt-in. Nothing changes for a page that doesn't ask for it.

![The Viewing Light demo page: a dark page outside in shade, as designed and adjusted, with the stray light added to both pictures](screenshots/viewing-light-shade.png)

Every number below is **modelled** unless it says otherwise: computed by `huet/viewing` for a 16-inch MacBook Pro, a 35-year-old with brown eyes, half a meter away. Nothing here was measured with an instrument by this project. The screen's specifications are Apple's and RTINGS' measurements. Room light levels are typical values, and the automatic-brightness curve is a guess.

## The short version

1. **Stray light isn't one number.** It has a part that comes from the room and a part that comes from the page:

   ```
   stray light on a surface, as a share of white
     ≈ 0.005 × (lux on the screen ÷ the screen's white in cd/m²)     the room
     + spill × (the page's luminance − the surface's luminance)      the page, where the surface is darker
   ```

   `spill` is the share of its light the eye takes from beyond the surface: about 0.5% in the middle of a very large dark area, 1.5% to 4% in a card, and 9% for a dark detail under a degree across.

2. **Indoors, the page matters more than the room.** A dark card on a white page has 1.5% to 4% of white lying over it in any room, even a pitch black one. A dark page in a lit room has 0.4%.

3. **Outdoors, the room is everything.** In shade it adds 15% of white and in sun 90%. A dark theme's subtle fills go from 29 just-noticeable steps to under 4 in shade and under 1 in sun. A light theme barely changes in shade.

4. **One flare constant is the wrong shape.** 2.2% of white (PRs #87, #92, #93) is right for a dark surface a few degrees from white content. It's 5 to 15 times too much for a dark page indoors, and several times too little outdoors. The by-eye tuner in #93 found the same thing: about 2.2% on light and mid backgrounds, 0 to 1% on black. [What the flare constant ought to be](#what-the-flare-constant-ought-to-be) has the table.

5. **Huet should take the viewing conditions as a render-time option, not as part of a theme.** A theme says what colors mean. The room and the page change between two people using the same theme. `mountTheme` and `themeCss` now take a `viewing` option. Without it they return exactly what they did before.

## The model

Light adds up, so the model is a sum. At the spot you look at, the eye gets the surface's own light plus four kinds of stray light:

```
total = surface + leak + reflected + page glare + room glare        (all in cd/m²)

surface     = white × Y                       Y: the color's relative luminance, 0 to 1
leak        = white ÷ contrast ratio          a black pixel isn't quite black
reflected   = (diffuse + specular × behind) × E ÷ π
page glare  = Σ rings  weight(θ) × (mean page luminance on the ring − surface)
room glare  = Σ rings off the screen  weight(θ) × surround × E ÷ π
```

`E` is the light falling on the screen in lux. `diffuse` and `specular` are the two ways glass reflects: scattered in every direction, and mirrored. `behind` is how bright the thing mirrored is, as a multiple of a white surface in the room's light. `surround` is the reflectance of what's around the screen.

### The eye's scatter

The eye isn't a perfect camera. Its cornea, lens and the back of the eye scatter light, so a point of light becomes a sharp core with a wide, faint skirt. The CIE's 1999 "total glare function" describes the whole thing from 0 to 100 degrees, for any age and eye color:

```
PSF(θ) = [1 − 0.08 (A/70)⁴] × [ 9.2·10⁶ / (1 + (θ/0.0046)²)^1.5 + 1.5·10⁵ / (1 + (θ/0.045)²)^1.5 ]
       + [1 + 1.6 (A/70)⁴] × { 400 / (1 + (θ/0.1)²) + 3·10⁻⁸ θ²
                               + p × [ 1300 / (1 + (θ/0.1)²)^1.5 + 0.8 / (1 + (θ/0.1)²)^0.5 ] }
       + 2.5·10⁻³ p                                                   per steradian
```

`θ` is the angle from the line of sight in degrees, `A` the age in years, and `p` the eye's pigment: 0 for very dark eyes, 0.5 for brown, 1 for blue or green.

The model cuts this into rings around the line of sight, whose weights sum to 1. The luminance the eye delivers at a point is the weighted mean of the scene over those rings. That has two useful properties:

- A uniform field comes back unchanged. The eye scatters as much in as out.
- A dark spot in a bright field is filled in, and a bright spot in a dark field loses a little. No separate "veil" formula is needed.

At 35, 32% of the eye's light at a point comes from more than 0.1° away, 7% from more than 1°, 4% from more than 3° and 2.3% from more than 10°. At 65 those are 36%, 10%, 6.6% and 4%.

### What the eye can detect

Adrian's 1989 model gives the smallest luminance difference an eye detects, for a disc of angular size `α` (minutes of arc) on a background of luminance `L`:

```
ΔL = 2.6 × ( √Φ ÷ α + √L )² × age factor

L ≥ 0.6 cd/m²           √Φ = log₁₀(4.1925 L^0.1556) + 0.1684 L^0.5867      √L = 0.05946 L^0.466
0.00418 < L < 0.6        log √Φ = −0.072 + 0.3372 log L + 0.0866 (log L)²    log √L = −1.256 + 0.319 log L
L ≤ 0.00418              log √Φ = 0.028 + 0.173 log L                        log √L = −0.891 + 0.5275 log L + 0.0227 (log L)²

age factor = (age − 19)² ÷ 2160 + 0.99        from 23 to 64
           = (age − 56.6)² ÷ 116.3 + 1.43     from 65 to 75
```

The first term is Ricco's law: for small details, what matters is the total light. The second is Weber's law: for large ones, the ratio. A hairline is treated as the disc with the same area, counting at most one degree each way, since the eye doesn't sum light over more than that.

Glare enters the standard way: the stray light is added to the background, `L = total`. It's added to the detail as well, so the difference between them stays the same in cd/m² while the threshold rises.

### Visibility, in steps

One threshold is one just-noticeable step. Counting steps from a detail's luminance to its background's gives how visible it is:

```
steps = ∫ dL ÷ ΔL(L)      from the background's total luminance to the detail's
```

Under 1 step, a detail can't be seen. Huet's `huet-bg-5` on black is about 29 steps under the reference conditions, and text is hundreds.

### What was intended

To say a detail is *less visible than it should be*, the model needs to know what it should be. It counts the same steps under sRGB's reference viewing conditions (IEC 61966-2-1): an 80 cd/m² screen with 1% flare. That's the nearest thing there is to "what a hex color means".

### Compensation

`compensate` moves the detail's OKLab lightness away from its background, keeping its hue and chroma, until it's as many steps away as intended. It only ever adds contrast. Where even black or white isn't enough, it says so.

For a whole theme, `compensator` does the same for every color against the surface it sits on. In strong light the screen can't show everything a theme was meant to: white on black in sun is fewer steps than a subtle fill was meant to be. So every color gets the same *share* of its intended steps, and the theme's colors stay apart and in order instead of all ending up white.

## What's established and what's a judgment

| Part | Standing |
|---|---|
| Light adds: stray light is a sum, the same on a detail and its background | Physics |
| The eye's scatter (CIE total glare function), its rise with age and with lighter eyes | Established. A CIE standard, fitted to many studies. People of one age differ by about a factor of 1.6 either way |
| Glare as extra background luminance | Established. It's how road and tunnel lighting standards use these same two models together |
| Detection thresholds (Adrian) | Established for what it measured: a uniform disc on a uniform background, steady, seen for 2 seconds or more, by alerted observers who catch it 99.93% of the time |
| Screen reflectance × room light | Physics, with RTINGS' measured reflectances for the 2021 model |
| Counting steps by integrating thresholds | A common construction (Fechner's), but a **judgment** as a measure of how different two colors *look*. Thresholds say what can be seen at all. They're less sure about how big a clearly visible difference looks |
| sRGB reference viewing as "what was intended" | **Judgment.** Set `reference` to change it, such as `{ white: 80, flare: 0 }` for colors spaced in plain L\* |
| `carryover`: how much the eye stays adapted to the page as a whole | **Judgment**, and off by default. See [gaps](#gaps) |
| Room light levels (30, 150, 500, 10,000, 60,000 lux) | Typical values, not measured |
| The automatic-brightness curve | **A guess.** Apple doesn't publish it |
| A detail's size as an equal-area disc, capped at one degree | **Judgment** |
| One spot per background for a whole theme | **Judgment**: a theme can't know where its surfaces are |

## How big each effect is

On the 16-inch MacBook Pro, at the brightness it would pick for the room (a guess: 40 cd/m² in the dark, 280 in an office, 500 from about 2,000 lux). "Pill" is a `huet-bg-5` fill, 90 × 32 px: `#111111` on a black page, `#f0f0f0` on a white one. Steps are "as seen, of intended".

| Room | Lux | White | Page | Stray light | Off the glass | Page, in the eye | Room, in the eye | Pill | Restored by |
|---|--:|--:|---|--:|--:|--:|--:|--:|---|
| Pitch black | 0 | 40 | dark | 0.00% | 0.00% | 0.00% | 0.00% | 84 of 29 | no change |
| | | | white | −1.67% | 0.00% | −1.67% | 0.00% | 14.0 of 14.4 | `#efefef` |
| Dim | 30 | 99 | dark | 0.15% | 0.10% | 0.00% | 0.05% | 73 of 29 | no change |
| | | | white | −1.52% | 0.10% | −1.67% | 0.05% | 15.0 of 14.4 | no change |
| Lit room | 150 | 171 | dark | 0.43% | 0.29% | 0.00% | 0.14% | 55 of 29 | no change |
| | | | white | −1.24% | 0.29% | −1.67% | 0.14% | 15.5 of 14.4 | no change |
| Bright office | 500 | 279 | dark | 0.87% | 0.59% | 0.00% | 0.29% | 38 of 29 | no change |
| | | | white | −0.80% | 0.59% | −1.67% | 0.29% | 15.9 of 14.4 | no change |
| Outside, shade | 10,000 | 500 | dark | 15.1% | 12.0% | 0.00% | 3.2% | 3.8 of 29 | `#3e3e3e` |
| | | | white | 13.5% | 12.0% | −1.67% | 3.2% | 14.4 of 14.4 | no change |
| Outside, sun | 60,000 | 500 | dark | 90.8% | 71.7% | 0.00% | 19.1% | 0.7 of 29 | `#898989` |
| | | | white | 89.2% | 71.7% | −1.67% | 19.1% | 8.7 of 14.4 | `#e6e6e6` |

These come from a test, so they can't drift from the code: [`index.test.ts`](../packages/huet/src/viewing/index.test.ts) snapshots them.

The table's pages are one flat color, so the "page, in the eye" column is 0 on the dark page: there's nothing bright on it to spill. A real page isn't flat. This is the stray light on a black square in the middle of a white page, from the page alone (pitch black room):

| Black square, side | Its edge is this far from its middle | Stray light in the middle | Half a degree in from its edge |
|--:|--:|--:|--:|
| a dot | under 0.5° | 8.8% | |
| 100 px | 1.1° | 4.1% | |
| 200 px | 2.3° | 2.6% | 3.9% |
| 400 px | 4.6° | 1.5% | 3.3% |
| 800 px | 9.1° | 0.55% | 2.9% |

It scales with the page: the 400 px square has 1.5% on a white page, 0.73% on a page of half white's luminance, and 0.26% on mid-gray (18%). The room adds its own on top: 0.43% in a lit room.

## What surprised me

- **A dark page in a normal room loses nothing.** The reference conditions already assume 1% flare. A MacBook Pro in a lit room has 0.4%, so `#111111` on black is *more* visible there than sRGB promises. The trouble starts when something bright shares the page, or the screen goes outside.
- **Dark on dark is more detectable than light on light.** `#111111` on black is 29 steps under the reference conditions, and `#f0f0f0` on white is 14, though both are `huet-bg-5`. Dark details only lose that lead when stray light passes about 4% of white. That doesn't match how they *look*, which is the limit of counting thresholds. See [gaps](#gaps).
- **Light mode is about ten times more robust outdoors.** In shade a white page's subtle fill keeps all of its steps and a dark page's keeps an eighth. Stray light is added to both, but a white page's own light is a hundred times what a dark one's is.
- **The mirror matters more than the haze.** The MacBook's glass scatters 0.18% of the light on it and mirrors 1.73%. So what's behind you counts for most of the reflection: a window behind you is ten times a wall.
- **Automatic brightness nearly cancels the room indoors.** Room stray light goes with lux ÷ nits, and the screen brightens as the room does. From dim to bright office the lux goes up 17 times and the stray light 6 times.
- **The mini-LED's blacks only matter in the dark.** At 1,000,000:1 the leak is never visible in the sum. An ordinary 1,200:1 LCD leaks 0.08% of white, which takes `#111111` on black from 84 steps to 58 in a pitch black room and is lost in the room's light anywhere else.
- **A bright page is harder on older eyes.** The light scattered more than a degree is 7% at 35 and 13% at 75, so the page term nearly doubles.

## What was left out, and why

| Effect | Size (my estimate) | Why it's out |
|---|---|---|
| The page lighting your face and the room, and that coming back off the glass | About 0.07% of white for a full white page at 500 cd/m²: the screen puts about 150 lux on a face half a meter away | At most a twentieth of what the eye scatters from the same page |
| Mini-LED blooming: light from a lit zone leaking into dark pixels beside it | Under 0.1% of the nearby white. I have no measurement | The eye scatters 3% to 9% onto the same spot |
| Pupil size | The CIE found no significant effect on scatter. Thresholds are in luminance, measured with natural pupils | Already inside both fits |
| Positive and negative contrast differing | Adrian has a factor for it. Later work disputes it | Uncertain, and small for details over a few minutes of arc |
| How long you look | Under 2 seconds, thresholds rise | UI is looked at for longer |
| Looking away from the detail | Thresholds rise off-center | The detail is assumed to be looked at |
| Surround effects on appearance (CIECAM16's surround, Bartleson–Breneman) | Changes how contrasty a page *looks* in a dim room | An appearance effect, not a visibility one. See [gaps](#gaps) |
| Contrast sensitivity functions (Barten, castleCSF) | The same physics for gratings | Adrian's model takes a detail of a given size directly, with age. I couldn't verify Barten's constants from a primary source, so I didn't use them |
| Color: stray light is treated as white | Room light is often warm | It moves visibility far less than luminance does |

## What the flare constant ought to be

PRs #87, #92 and #93 space explicit strengths in "flared L\*": L\* of `(Y + f) ÷ (1 + f)`, with `f` = 0.022. That formula is the right shape for a *given* amount of stray light. The model here says what the amount is:

| Situation | Stray light on a dark surface, as a share of white |
|---|--:|
| Dark page, pitch black room | 0% |
| Dark page, dim to lit room | 0.15% to 0.45% |
| Dark page, bright office | 0.9% |
| Dark page by a bright window (about 2,000 lux at full brightness) | 2% |
| Dark card or code block on a white page, any room | 1.5% to 4% (plus the room's) |
| A dark hairline or icon on a white page | 9% |
| Anything, outside in shade | 13% to 15% |
| Anything, outside in sun | 90% |

So:

- **2.2% is right for a dark surface a few degrees from white**, such as a code block on a light page. It's what #93's tuner found on light and mid backgrounds.
- **It's too much for a dark theme's root**, by 5 to 15 times indoors. #93's tuner found 0 to 1% on black, and the model says 0.15% to 0.9%. The two agree without either being fitted to the other.
- **It's far too little outdoors**, but no spacing fixes that. Outdoors needs the colors themselves moved.
- **APCA's soft clamp** lifts black to 0.45% of white, which matches a dark page in a lit room, and nothing else in the table.

If Huet keeps a static assumption, the right shape has two terms instead of one:

```
flare(surface) = room + spill × max(0, Y_page − Y_surface)

room  ≈ 0.004      a lit room at automatic brightness
spill ≈ 0.025      a card-sized surface
```

On a white page, a black surface gets 0.029. On a black page, every surface gets 0.004. That reproduces both of the tuner's findings. `Y_page` is the root background's luminance, which the solver already has.

This is a recommendation for whoever triages those PRs. This branch doesn't touch them.

## The proposal for Huet

Three places this could live:

1. **A static assumption baked into the solver**, like the flare PRs. Cheap, and right for one situation.
2. **A per-theme setting.** But the room isn't a property of a theme. Two people with the same theme sit in different light.
3. **A render-time option, next to `background`.** This is what the branch does.

```ts
import { mountTheme, themeCss } from "huet";
import { compensator, macBookPro16, pageOfElement, rooms, typicalViewer, uniformPage } from "huet/viewing";

// Static: assume a room and a page of one color. Works on a server.
const scene = {
  display: { ...macBookPro16, white: 280 },
  room: rooms["bright office"],
  viewer: typicalViewer,
  page: uniformPage(0), // the page background's relative luminance: 0 for black, 1 for white
};
const css = themeCss(theme, { background: 0, viewing: compensator(scene) });

// Runtime: read what the page shows.
const handle = mountTheme(root, theme, { background: 0, viewing: compensator({ ...scene, page: pageOfElement(document.body) }) });
handle.update(theme, { viewing: null }); // off again
```

`viewing` is any function `(color, background, kind) => color`. `compensator` makes one from a scene. `kind` is what the color paints: a fill, text or a hairline, since a hairline needs more than a fill does.

What it costs and what it can't do:

- **Defaults don't change.** Without `viewing`, nothing in the solver runs differently. A test checks that `themeCss` writes the same CSS.
- **`huet/viewing` is its own entry**, so pages that don't use it don't load it.
- **The browser can't sense the room.** There's no ambient light API that ships. The page has to ask, offer a "bright surroundings" switch, or assume. `prefers-contrast: more` is a reasonable trigger for a stronger assumption.
- **A theme doesn't know where its surfaces are**, so each background is judged at one spot: a place on the page about as light as it, with the median stray light of such places. A dark card on a light page gets the stray light of a dark area, not of the page's middle.
- **`pageOfElement` is an estimate.** It reads background colors, text and the average color of images. It skips gradients, background images, borders and shadows.
- **In strong light everything can't be restored.** Colors then keep their order and share what the screen can show.

## Checking it with your own eyes

A screenshot can't show glare, since it happens in the room and in the eye. So the demo page says so, shows numbers instead, and has a check.

**The eye check** (bottom of the demo page) goes full screen and shows a square patch that you make stronger until you can only just see it. Four screens, twice each:

| Screen | What it measures | What gets fitted |
|---|---|---|
| A patch on white | How big a difference you need | `viewer.threshold` |
| A patch in a small black panel inside white | How much white your eye scatters onto it, 2.3° away | `viewer.scatter` |
| A patch in a large black panel inside white | The same, 6.4° away | `viewer.scatter` |
| A patch on a black screen | How much light the room adds | `room.illuminance` |

![One screen of the eye check: a square patch in a black panel inside a white screen](screenshots/viewing-light-eye-check.png)

Hex colors are too coarse for this: next to black one step of an 8-bit channel is hundreds of thresholds, and next to white about one. So the patch is dithered between two neighboring values, in 256 levels.

The page then shows what you saw beside what the model expected, the stray light each of your answers implies, and the fitted settings, with a button to use them. These results are a test's made-up viewer, not a person's:

![The eye check's results: each screen's faintest patch beside the model's, and the fitted threshold, scatter and room light](screenshots/viewing-light-eye-results.png)
 The fit is tested: a made-up viewer with known settings is recovered ([`fit.test.ts`](../src/demo/components/viewing/fit.test.ts)).

What to keep in mind when reading the result:

- Set the room and the screen's white on the page to match yours first, and turn automatic brightness off so the screen holds still.
- The black-screen trial is the weakest. In a dark room the model expects a patch 3 times fainter than the dither can show, and eyes need many minutes to adapt that far. It's useful in a lit room.
- Setting a patch by hand gives higher thresholds than Adrian's lab observers had. I'd expect a `threshold` of 1.5 to 3, not 1.
- macOS color management sits between the page and the panel. It shouldn't move grays much, but it isn't checked.

## Gaps

- **Visibility isn't appearance.** The model counts thresholds. It says `#111111` on black is easier to *detect* than `#f0f0f0` on white, but #93 started because the dark one *looked* too faint. Where they disagree, the by-eye tuner in #93 is the better witness for how even a row of steps looks, and this model is the better witness for whether a detail can be seen at all and for how much stray light there is. They agree on the stray light.
- **Adaptation to the page as a whole** is the likely bridge between the two. `carryover` models it: at 1/3, steps darker than the page follow a cube root, as L\* does. With it, `#111111` on a black card in a white page drops from 20 of 29 steps to 12 (at 0.15) or 7 (at 1/3). It's off by default because I have no measurement to set it by. The eye check doesn't fit it.
- **Nothing was measured here.** No luminance meter, no lux meter. The eye check is the only empirical hook, and nobody has run it on a real screen yet: the tests drive it with a made-up viewer.
- **One display.** The presets are a 2021 16-inch MacBook Pro. A nano-texture panel reflects differently, and I found no measured figures for it.
- **Reflections are averaged.** The mirror term uses one brightness for "what's behind you". A real reflection is an image, with a bright window in one corner.
- **Chroma isn't modelled.** Stray light also washes out color.

## Sources

- **CIE total glare function:** CIE 135/1-1999, *Disability glare* (Vos and van den Berg). Equation as printed in T. J. T. P. van den Berg, L. Franssen, B. Kruijt and J. E. Coppens, "History of ocular straylight measurement: A review", *Zeitschrift für Medizinische Physik* 23 (2013), 6–20. I read the equation there. The same paper gives the simpler forms (`10/θ³ + [1 + (A/62.5)⁴] × 5/θ²` from 0.1° to 30°, and the age-adapted Stiles–Holladay `[1 + (A/70)⁴] × 10/θ²` from 3° to 30°) and the finding that pupil size doesn't matter.
- **Adrian's visibility model:** W. Adrian, "Visibility of targets: Model for calculation", *Lighting Research & Technology* 21 (1989), 181–188. Constants as printed in D. Kline, E. Kline and R. Kline, *Journal of Science and Technology in Lighting* 44 (2020), 25–33, [doi:10.2150/jstl.IEIJ200000640](https://doi.org/10.2150/jstl.IEIJ200000640). That paper prints the glare function's last term as `0.025 p`. Van den Berg's `0.0025 p` is the one used.
- **sRGB reference viewing conditions:** IEC 61966-2-1:1999, as summarized on [Wikipedia](https://en.wikipedia.org/wiki/SRGB): 80 cd/m², 64 lux, 1% flare for encoding, and 200 lux with 5% flare as "typical".
- **The display:** Apple's technical specifications for the 16-inch MacBook Pro ([2021](https://support.apple.com/en-us/111901), [November 2023](https://support.apple.com/en-us/117737), [2024](https://support.apple.com/en-us/121554)): 16.2 inches, 3456 × 2234 at 254 pixels per inch, 1,000,000:1, SDR brightness 500 nits (2021), 600 (2023), up to 1000 outdoors (2024).
- **Reflections and brightness range:** RTINGS' review of the 2021 model: 1.91% total reflections, of which 0.18% indirect, and a 4 to 469 cd/m² SDR range. I read these from search-result tables, not the review page, which needs a login.
