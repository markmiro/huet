# Viewing light: what the room, the page and the eye do to contrast

A color on a screen never reaches the eye alone. The room reflects off the glass, and the eye scatters the rest of the page and the room over whatever you look at. That extra light lands on a detail and on its background alike, so the difference between them shrinks.

`huet/viewing` models how much, how strong the difference then looks, and what colors undo it. This page gives the reasoning, the equations and their sources, the evidence, how big each effect is, and what it means for Huet.

- **Try it:** `pnpm dev`, then <http://localhost:8731/viewing-light>.
- **Code:** [`packages/huet/src/viewing`](../packages/huet/src/viewing/index.ts).
- **Status:** experimental and opt-in. Nothing changes for a page that doesn't ask for it.

![The Viewing Light demo page: a dark page outside in shade, as designed and adjusted, with the stray light added to both pictures](screenshots/viewing-light-shade.png)

Every number below is **modelled** unless it says otherwise: computed by `huet/viewing` for a 16-inch MacBook Pro, a 35-year-old with brown eyes, half a meter away. This project measured nothing with an instrument. The screen's specifications are Apple's and RTINGS' measurements. Room light levels are typical values, and the automatic-brightness curve is a guess. The one set of measurements by eye is [Mark's gray rows](#the-evidence-one-persons-gray-rows).

## The short version

1. **Two questions, two numbers.** *Can it be seen at all* is a count of detection thresholds (`steps`). *How strong does it look* is a difference in lightness as the eye gets it, in L\* points (`strength`). Indoors nearly everything can be seen, so strength is the one that matters. Outdoors a dark theme's subtle fills drop to a few thresholds, and then that count takes over.

2. **Strength is a cube root over a veil.** The eye's response to light is close to a cube root, as CIE L\* says. What L\* leaves out is the light lying over the color: the stray light at that spot, plus a small floor of the eye's own. The veil takes almost nothing from light colors and a great deal from dark ones.

3. **Stray light isn't one number.** It has a part that comes from the room and a part that comes from the page:

   ```
   stray light on a surface, as a share of white
     ≈ 0.005 × (lux on the screen ÷ the screen's white in cd/m²)     the room
     + spill × (the page's luminance − the surface's luminance)      the page, where the surface is darker
   ```

   `spill` is the share of its light the eye takes from beyond the surface: about 0.5% in the middle of a very large dark area, 1.5% to 4% in a card, and 9% for a dark detail under a degree across.

4. **Light spills from bright to dark, never the other way.** So the page hurts dark details near bright ones, in light mode and in dark mode alike. A subtle fill on a white page loses nothing to the page. A subtle fill on a dark card in a white page loses 20 to 60%. A subtle fill on a dark page loses nothing if the page is flat, and about half if the page shows a bright video.

5. **That last case is the YouTube demo.** Its dark-mode pills were `#111111` on black and looked barely there. The model says a flat black page would show them stronger than light mode's. But that page has a bright video and thumbnails on it, which put 1 to 3% of white over the pills. With that they come out half as strong as the same pills in light mode. `#1a1a1a`, which is what a 2.2% flare gives, is the color that makes them equal.

6. **So 2.2% is a fair static flare, and round 1 was wrong to call it 5 to 15 times too much.** It's right for a dark page with bright content on it and for dark surfaces inside a light page. It's about twice what a flat dark page needs, which errs toward being seen. It's far too little outdoors. [What the flare constant ought to be](#what-the-flare-constant-ought-to-be) has the table.

7. **Huet should take the viewing conditions as a render-time option, not as part of a theme.** A theme says what colors mean. The room and the page change between two people using the same theme. `mountTheme` and `themeCss` take a `viewing` option. Without it they return exactly what they did before.

## The plain answer: a white page and a dark page, in the dark

Mark's observation was: "If the background of the page itself is white or if it's dark, even regardless of the ambient light, the page itself ends up making it hard to see more subtle contrast in smaller parts of the UI."

The model agrees, with one condition: the page only does this to details that are **darker than something near them**. All of this is for a pitch black room, so none of it is ambient light. "Meant" is how strong the same two colors look under the conditions sRGB colors are defined for.

**A white page.** A light subtle fill (`#f0f0f0` on white, 90 × 32 px) looks 103% as strong as meant. The page costs it nothing. Dark surfaces inside the page are the ones that lose. This is a `#111111` fill on a black card in the middle of a white page:

| Black card, side | Light the white throws over it | The fill looks | Color that restores it |
|--:|--:|--:|---|
| 100 px | 4.2% of white | 43% as strong as meant | `#1e1e1e` |
| 200 px | 2.6% | 59% | `#191919` |
| 400 px | 1.5% | 82% | `#141414` |
| 800 px | 0.55% | 127% | no change |

A small square or a hairline in the same card loses about the same share. In a lit room the middle rows lose a little more: `#1f1f1f`, `#1a1a1a` and `#161616` restore them.

**A dark page.** If the page is flat black, a dark subtle fill (`#111111` on black) loses nothing. It looks twice as strong as meant, because there's less light over it than sRGB assumes. A white card on that page costs its own light fill nothing either (103 to 108%).

But a dark page is rarely flat. This is the YouTube demo in dark mode, where the pills first looked too faint:

![The YouTube demo in dark mode: a bright video, a column of thumbnails, and dark pills under and beside them](screenshots/viewing-light-youtube-dark.png)

The video and the thumbnails make this page 15% as bright as a white one. Read from a screenshot of the page, with the same model:

| Fill on the dark page | Light the page throws over it | It looks | The same fill in light mode | Dark color that matches light mode |
|---|--:|--:|--:|---|
| "Share" pill, under the video | 0.93% of white | 2.7 L\* points | 4.6 | `#181818` |
| "Insects" chip, beside the thumbnails | 2.2% | 2.0 | 4.9 | `#202020` |
| Chip next to the white "All" chip | 2.9% | 1.6 | 3.9 | `#232323` |
| "Create" pill, in the top bar | 0.68% | 3.6 | 4.8 | `#161616` |
| Any of them, if the page were flat black | 0% | 6.5 | | `#0b0b0b` |

So on that page, in a pitch black room, the dark pills look 40 to 75% as strong as the same pills in light mode. In a lit room it's 36 to 58%, and the matching colors are `#1a1a1a` to `#252525`. A browser test reads the page and checks these ranges ([`viewing-light.spec.ts`](../tests/viewing-light.spec.ts)).

**Small details.** Size costs the same on both pages, and it isn't the page's doing: the eye's optics spread a small detail's light onto what's around it. Of the difference a detail makes, a 90 × 32 px fill keeps 90%, an 8 px square 69%, a 2 px stroke about 48% and a 1 px hairline 37%. On a white page a `#f0f0f0` hairline looks 37% as strong as a fill of the same color, and would need `#d9d9d9` to look like the fill. On a flat black page in a pitch black room a `#111111` hairline looks as strong as the fill was meant to, since dark details there start with strength to spare. In a lit room it's 60%, and `#191919` restores it.

## The model

### Light adds up

At the spot you look at, the eye gets the surface's own light plus four kinds of stray light:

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

### Whether it can be seen: steps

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

One threshold is one just-noticeable step:

```
steps = ∫ dL ÷ ΔL(L)      from the background's total luminance to the detail's
```

Under 1 step, a detail can't be seen.

### How strong it looks: strength

Counting thresholds answers the wrong question for a detail that's plainly visible. It says `#111111` on black is 84 thresholds away in the dark and `#f0f0f0` on white is 14, so the dark one should look six times as strong. Nobody sees that. Spacing grays by thresholds also fits Mark's rows worst of everything tried.

What does fit is lightness as CIE L\* has it, a cube root of luminance, with the light lying over the color put inside the root:

```
seen lightness(Y) = 116 × ∛( (Y + veil) ÷ (1 + veil) )

veil     = stray light at the spot ÷ white  +  floor
strength = | seen lightness(background + difference) − seen lightness(background) |

difference = (Y_detail − Y_background) × kept × max(0, 1 − 1 ÷ steps)
```

- **`veil`** is the model's own stray light at that spot (everything in `total` but the surface), plus `viewer.floor`.
- **`floor`** is light the eye acts as if it had over everything: the eye's own noise, and whatever stray light the model leaves out. The default is 0.3% of white. Mark's rows put it between 0 and 0.7%.
- **`kept`** is the share of a detail's light the eye's optics leave on it. The rest is spread over what's around it. It comes from the same glare function: 90% for a pill, 37% for a 1 px hairline.
- **`1 − 1 ÷ steps`** makes strength reach 0 where the detail stops being detectable. It follows Kulikowski's finding that the contrast a pattern appears to have is its contrast less the threshold. At 10 steps it takes 10%, at 50 steps 2%.

Two things about this scale:

- **L\* is the same scale with a fixed veil.** L\* swaps the cube root for a straight line below L\* 8. A veil of 0.9% of white gives the same slope at black. So plain L\* is right for a spot with about 0.9% of white over it. With less, dark steps look bigger than L\* says. With more, smaller.
- **The "flared L\*" in PRs #87, #92 and #93 is this scale too.** L\* of `(Y + f) ÷ (1 + f)` is the same as `seen lightness` once `f` is past L\*'s straight part. The model here adds what `f` is at each spot.

### When each one governs

Strength governs wherever a detail has many steps to spare, which is every room indoors: the pill has 38 to 84 steps there. Steps govern when stray light gets near the detail's own light. Outside in shade the dark pill has 3.8 steps and 16% of its strength. In sun it has 0.7 steps and can't be seen. Text keeps hundreds of steps almost everywhere, so for text only strength matters, and APCA is the better tool for it.

### What was meant

To say a detail looks *weaker than it should*, the model needs to know what it should look like. It works out the same strength under sRGB's reference viewing conditions (IEC 61966-2-1): an 80 cd/m² screen with 1% flare, plus the same floor. That's the nearest thing there is to "what a hex color means".

Under those conditions, equal L\* steps aren't equally strong. `#111111` on black is 3.05 L\* points and `#f0f0f0` on white is 4.29, though both are 5 L\* from the page. The dark fill that matches the light one is `#161616`.

### Compensation

`compensate` moves the detail's OKLab lightness away from its background, keeping its hue and chroma, until it looks as strong as meant. It only ever adds contrast. Where even black or white isn't enough, it says so.

For a whole theme, `compensator` does the same for every color against the surface it sits on. In strong light the screen can't show everything a theme was meant to. So every color gets the same *share* of its meant strength, and the theme's colors stay apart and in order instead of all ending up white.

## The evidence: one person's gray rows

On 17 November 2026, Mark used the by-eye tuner from PR #93 to set ten rows of eleven grays. Each row starts at a background color and runs to black or white, and he moved each gray until every step looked as big as the next. It was one rough pass, on a black page, on his own screen, in a room nobody measured. The rows are in [`evidence.test.ts`](../packages/huet/src/viewing/evidence.test.ts), which checks every claim in this section.

**What the rows show (measured by eye):**

- On light backgrounds, the step into black is 1.65 to 1.8 times an even L\* step. On dark backgrounds, the step next to black is no bigger than an even one.
- So the dark end needs stretching next to something light, and doesn't on a dark page. A single flare value can't do both. The thread found this at the time: his rows on black wanted 0 to 1%, and that was the setting the faint pills came from.

**How ways of spacing grays fit them** (root mean square miss over all 110 grays, in L\*):

| Spacing | Miss |
|---|--:|
| Counting detection thresholds (round 1's `steps`) | 5.9 to 6.6 |
| Equal ratios of luminance (Weber) | 3.8 |
| Plain L\* | 3.4 |
| L\* with a fixed 2.2% flare | 1.8 |
| **Cube root over the model's stray light + the floor** | **1.3** |

The last row has one fitted number, the floor. The stray light is what the model computes for the tuner's own layout: a band of the row's color across the page, with the swatches in it.

**The optics predict what he set, without fitting.** Where a white row meets black, the model puts 2.3 to 3.2% of white over the darkest swatches. His three light rows imply about 2.5%. On the black row the model has 0.2 to 0.5%, and his rows imply 0 to 1%.

**What the rows say about the settings:**

- **The exponent is 1/3.** 0.30 and 0.37 are each a little worse, and 0.25 and 0.43 miss by more than 1.5 times as much.
- **The floor is 0 to 0.7%**, depending on the room he was in: 0 if it was a bright office, up to 0.3% in a lit room, 0.5% in a dim one, 0.7% in the dark. 2% is worse than 0 in every room.
- **Crispening is small.** He set the step next to the background at 0.7 to 1.07 of an even L\* step, so a step there looks a little bigger than its size. It's the same at both ends, so the model leaves it out.
- **A surround that changes the exponent doesn't fit.** CIECAM16's lightness exponent would go from about 0.43 on a black background to 0.72 on white. His rows have the same exponent on every background.

**What published work says:**

- Whittle (1992): equal-looking lightness steps follow the same curve as discrimination thresholds measured against a fixed background, with extra sensitivity at the background. That's the crispening above.
- Kane and Bertalmío (2019) revisit Whittle's data and tie detection thresholds, discrimination thresholds and brightness together in one model.
- Kulikowski (1976): above threshold, the contrast a grating appears to have is its contrast less its threshold. That's where `1 − 1 ÷ steps` comes from. I read this as others report it, not in the paper.
- Fairchild and Chen's hdr-CIELAB (2011) replaces the cube root with a curve that saturates. It matters above white, not near black.
- Design practice asks for more than his rows do. Radix's dark gray scale starts `#111111`, `#191919` for its two backgrounds, and its light scale `#fcfcfc`, `#f9f9f9`. Read as "these look equally far apart", those dark steps imply 2 to 5% of white over black.

## What's established and what's a judgment

| Part | Standing |
|---|---|
| Light adds: stray light is a sum, the same on a detail and its background | Physics |
| The eye's scatter (CIE total glare function), its rise with age and with lighter eyes | Established. A CIE standard, fitted to many studies. People of one age differ by about a factor of 1.6 either way |
| Glare as extra background luminance | Established. It's how road and tunnel lighting standards use these same two models together |
| Detection thresholds (Adrian) | Established for what it measured: a uniform disc on a uniform background, steady, seen for 2 seconds or more, by alerted observers who catch it 99.93% of the time |
| Screen reflectance × room light | Physics, with RTINGS' measured reflectances for the 2021 model |
| Lightness as a cube root of luminance | Established as CIE L\*, for a mid-gray surround. That it holds on every background is **one person's data** |
| Stray light inside the cube root | Follows from the above if lightness is set after the eye's optics, which is where the retina is. Checked against one person's data |
| `floor` at 0.3% | **A fit to one person's data**, with a range of 0 to 0.7% |
| `kept`: a small detail looks weaker by the share of light its optics spread | **Judgment.** The optics are established. That looks follow them one for one isn't checked. The matching test's last trial checks it |
| Strength less the threshold (Kulikowski) | Published for gratings. Applied here to fills: **judgment**, and it only matters under about 10 steps |
| sRGB reference viewing as "what was meant" | **Judgment.** Set `reference` to change it |
| Room light levels (30, 150, 500, 10,000, 60,000 lux) | Typical values, not measured |
| The automatic-brightness curve | **A guess.** Apple doesn't publish it |
| A detail's size as an equal-area disc, capped at one degree | **Judgment** |
| One spot per background for a whole theme | **Judgment**: a theme can't know where its surfaces are |

## How big each effect is

On the 16-inch MacBook Pro, at the brightness it would pick for the room (a guess: 40 cd/m² in the dark, 280 in an office, 500 from about 2,000 lux). The page is one flat color. "Pill" is a `huet-bg-5` fill, 90 × 32 px: `#111111` on a black page, `#f0f0f0` on a white one. Strength is "as seen, of meant", in L\* points.

| Room | Lux | White | Page | Stray light | Off the glass | Page, in the eye | Room, in the eye | Pill's strength | Steps | Restored by |
|---|--:|--:|---|--:|--:|--:|--:|--:|--:|---|
| Pitch black | 0 | 40 | dark | 0.00% | 0.00% | 0.00% | 0.00% | 6.5 of 3.1 | 84 | no change |
| | | | white | −1.67% | 0.00% | −1.67% | 0.00% | 4.4 of 4.3 | 14 | no change |
| Dim | 30 | 99 | dark | 0.15% | 0.10% | 0.00% | 0.05% | 5.4 of 3.1 | 73 | no change |
| | | | white | −1.52% | 0.10% | −1.67% | 0.05% | 4.4 of 4.3 | 15 | no change |
| Lit room | 150 | 171 | dark | 0.43% | 0.29% | 0.00% | 0.14% | 4.3 of 3.1 | 55 | no change |
| | | | white | −1.24% | 0.29% | −1.67% | 0.14% | 4.4 of 4.3 | 16 | no change |
| Bright office | 500 | 279 | dark | 0.87% | 0.59% | 0.00% | 0.29% | 3.3 of 3.1 | 38 | no change |
| | | | white | −0.80% | 0.59% | −1.67% | 0.29% | 4.4 of 4.3 | 16 | no change |
| Outside, shade | 10,000 | 500 | dark | 15.1% | 12.0% | 0.00% | 3.2% | 0.48 of 3.1 | 3.8 | `#303030` |
| | | | white | 13.5% | 12.0% | −1.67% | 3.2% | 3.8 of 4.3 | 14 | `#eeeeee` |
| Outside, sun | 60,000 | 500 | dark | 90.8% | 71.7% | 0.00% | 19.1% | 0 of 3.1 | 0.7 | `#5f5f5f` |
| | | | white | 89.2% | 71.7% | −1.67% | 19.1% | 2.1 of 4.3 | 8.7 | `#e2e2e2` |

These come from a test, so they can't drift from the code: [`index.test.ts`](../packages/huet/src/viewing/index.test.ts) snapshots them.

Reading the dark rows against the white ones gives how dark mode's pill compares with light mode's on a flat page: 147% as strong in the dark, 123% in a dim room, 96% in a lit room and 74% in a bright office. The dark color that matches the light pill is `#0b0b0b`, `#0e0e0e`, `#121212` and `#161616`.

**The screen's brightness matters as much as the room.** Room stray light goes with lux ÷ nits. The table assumes automatic brightness. With the screen held at 40 cd/m² in a lit room, the dark page has 1.8% of white over it instead of 0.43%, and `#111111` looks 52% as strong as the light pill instead of 96%. `#1b1b1b` matches then.

**The floor matters most in the dark.** It's the least certain setting, and where there's no other light it's all the veil there is:

| Floor | `#111111` on black against `#f0f0f0` on white, lit room | Pitch black |
|--:|--:|--:|
| 0 | 125% | 424% |
| 0.3% (default) | 96% | 147% |
| 0.7% | 76% | 100% |
| 2% | 49% | 56% |

The page's own light, for a black square in the middle of a white page, from the page alone (pitch black room):

| Black square, side | Its edge is this far from its middle | Stray light in the middle | Half a degree in from its edge |
|--:|--:|--:|--:|
| a dot | under 0.5° | 8.8% | |
| 100 px | 1.1° | 4.2% | |
| 200 px | 2.3° | 2.6% | 3.9% |
| 400 px | 4.6° | 1.5% | 3.3% |
| 800 px | 9.1° | 0.55% | 2.9% |

It scales with the page: the 400 px square has 1.5% on a white page, 0.73% on a page of half white's luminance, and 0.26% on mid-gray (18%). The room adds its own on top: 0.43% in a lit room.

## What surprised me

- **The faint pills were the video's doing.** I expected to find that dark fills on black look weak everywhere. On a flat black page the model, and Mark's own rows on black, say they don't. The page they looked weak on has a bright video on it.
- **A dark page with a picture on it behaves like a light page with a dark card in it.** Both put 1 to 3% of white over the dark parts. Dark mode doesn't escape the page's light, it just has less of it.
- **Light mode is safe from its own page.** Nothing on a white page is brighter than the page, so nothing spills onto its subtle fills. Light mode is also about ten times more robust outdoors: in shade the light pill keeps 89% of its strength and the dark one 16%.
- **Equal L\* steps aren't equal even on paper.** Under sRGB's own reference conditions, 5 L\* off black is 71% as strong as 5 L\* off white.
- **The mirror matters more than the haze.** The MacBook's glass scatters 0.18% of the light on it and mirrors 1.73%. So what's behind you counts for most of the reflection: a window behind you is ten times a wall.
- **Automatic brightness nearly cancels the room indoors.** From dim to bright office the lux goes up 17 times and the stray light 6 times. Turn it off and leave the screen dim, and a lit room does what an office does.
- **The mini-LED's blacks only matter in the dark.** An ordinary 1,200:1 LCD leaks 0.08% of white, which is lost in the room's light anywhere but a dark room.
- **A bright page is harder on older eyes.** The light scattered more than a degree is 7% at 35 and 13% at 75, so the page term nearly doubles.

## What was left out, and why

| Effect | Size (my estimate) | Why it's out |
|---|---|---|
| The page lighting your face and the room, and that coming back off the glass | About 0.07% of white for a full white page at 500 cd/m² | At most a twentieth of what the eye scatters from the same page |
| Mini-LED blooming: light from a lit zone leaking into dark pixels beside it | Under 0.1% of the nearby white. I have no measurement | The eye scatters 3% to 9% onto the same spot. The matching test's card trial would show it as light the model doesn't have |
| Crispening: steps next to the background look bigger | 0 to 30% of a step in Mark's rows, the same at both ends | Small, and it doesn't favor light or dark |
| A surround that changes the lightness exponent (CIECAM16, Bartleson–Breneman) | Would make the exponent 0.43 on black and 0.72 on white | Mark's rows have one exponent on every background |
| A label on a fill making the fill harder to see (masking) | Not known. The label's own stray light is small: 0.1 to 0.7% of white at the fill | The matching test measures it: one trial repeats another with labels on |
| A bright reflection as an image, such as a window in one corner | Can be several percent of white where it lands | The mirror term uses one average brightness for what's behind you |
| Pupil size | The CIE found no significant effect on scatter | Already inside both fits |
| Positive and negative contrast differing | Adrian has a factor for it. Later work disputes it | Uncertain, and small for details over a few minutes of arc |
| How long you look, and looking away from the detail | Thresholds rise | UI is looked at, for longer than 2 seconds |
| Contrast sensitivity functions (Barten, castleCSF) | The same physics for gratings | Adrian's model takes a detail of a given size directly, with age |
| Color: stray light is treated as white | Room light is often warm | It moves strength far less than luminance does |

## Other causes that were checked

The round 2 brief asked whether the faint pills had a simpler cause. What I found on Mark's Mac, from system files and not from a meter:

- **8-bit steps near black: no.** `#111111` is 17 steps above black, and each step there is 0.3 to 0.4 L\*. That's fine enough.
- **The tone curve: probably not, and the matching test checks it.** Both displays' color profiles use the sRGB curve, under which `#111111` is 0.56% of white. A panel following a plain 2.2 power curve would show it at 0.26%, half the light, and that alone would halve the pill. Whether the panels follow their profiles isn't measured. The stripes trial tells: on an sRGB panel the match is `#111111`, on a 2.2 panel about `#141414`.
- **Blooming: not on the main display.** It's a Studio Display, an LCD with no local dimming. Its black is 0.1% of white everywhere (RTINGS measured 1,052:1), which costs the pill about a tenth of its strength in a pitch black room and nothing noticeable in a lit one.
- **Brightness set low: it would do it, but automatic brightness is on** for both displays. See the note under the room table.
- **Bright content on the page: yes.** See [the plain answer](#the-plain-answer-a-white-page-and-a-dark-page-in-the-dark).

## What the flare constant ought to be

PRs #87, #92 and #93 space explicit strengths in "flared L\*": L\* of `(Y + f) ÷ (1 + f)`, with `f` = 0.022. That's the right formula. `f` stands for the veil at the place the color is shown: the stray light there plus the eye's floor. This is the veil the model has, and the dark `huet-bg-5` that looks as strong as light mode's `#f0f0f0` on white:

| Situation | Veil on a dark surface | Dark `huet-bg-5` that matches light mode |
|---|--:|---|
| Flat dark page, pitch black room | 0.3% | `#0b0b0b` |
| Flat dark page, dim to lit room | 0.45% to 0.75% | `#0e0e0e` to `#121212` |
| Flat dark page, bright office | 1.2% | `#161616` |
| sRGB's reference conditions | 1.3% | `#161616` |
| Dark page with a bright video and thumbnails (the YouTube demo), dark to lit room | 1% to 3.7% | `#161616` to `#252525` |
| Flat dark page, lit room, screen held dim (40 cd/m²) | 2.1% | `#1b1b1b` |
| Dark card or code block on a white page, any room | 1.8% to 4.5% | |
| A dark hairline or icon on a white page | 9% | |
| Anything, outside in shade | 13% to 15% | `#303030` restores what was meant |
| Anything, outside in sun | 90% | |

For comparison, the flare formula gives `#111111` at `f` = 0, `#131313` at 1% and `#1a1a1a` at 2.2%.

So:

- **2.2% is a fair single value.** `#1a1a1a` is what the YouTube demo's pills need in a lit room, and what a dark surface inside a light page needs. Mark approved it by eye on that page, and the model agrees with him there.
- **It's more than a flat dark page needs.** There `#1a1a1a` looks about 1.6 times as strong as light mode's pill in a lit room. His tuner rows on black say the same: they want 0 to 1%. Too strong is the safe side to be wrong on.
- **It's far too little outdoors**, but no spacing fixes that. Outdoors needs the colors themselves moved, which is what `viewing` is for.
- **APCA's soft clamp** lifts black to 0.45% of white. That matches a flat dark page in a lit room and nothing else in the table.

**What changed from round 1.** Round 1 said 2.2% was 5 to 15 times too much for a dark page indoors, and proposed `flare = 0.004 + 0.025 × max(0, Y_page − Y_surface)`. That treated a dark page as flat black and counted thresholds. On a real dark page with bright content, the formula would have left the pills at about `#121212`, which is the bug. I'd drop that proposal.

**My recommendation** for whoever triages those PRs: keep 2.2% as the static default. If a tighter fit is wanted later, the term to add is the page's bright content, and that's only known at runtime: `pageOfElement` reads it, and `compensator` applies it. This branch doesn't touch those PRs.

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

`viewing` is any function `(color, background, kind) => color`. `compensator` makes one from a scene. `kind` is what the color paints: a fill, text or a hairline.

The model itself is `viewing(scene)`:

```ts
const model = viewing(scene);
model.light("#000000", 0.5, 0.5);          // where the light at a spot comes from, and its flare
const seen = model.visibility({ color: "#111111", background: "#000000", width: 90, height: 32 });
seen.strength;   // how strong it looks here, in L* points
seen.intended;   // how strong it was meant to look
seen.steps;      // detection thresholds between the two: under 1 it can't be seen
seen.kept;       // the share of its light the eye's optics leave on it
model.compensate(detail).color;            // the color that looks as strong as meant
model.level(4.4, { background: "#000000", width: 90, height: 32 }); // the luminance that looks this strong here
```

What it costs and what it can't do:

- **Defaults don't change.** Without `viewing`, nothing in the solver runs differently. A test checks that `themeCss` writes the same CSS.
- **`huet/viewing` is its own entry**, so pages that don't use it don't load it.
- **The browser can't sense the room.** There's no ambient light API that ships. The page has to ask, offer a "bright surroundings" switch, or assume. `prefers-contrast: more` is a reasonable trigger for a stronger assumption.
- **A theme doesn't know where its surfaces are**, so each background is judged at one spot: a place on the page about as light as it, with the median stray light of such places. On the YouTube demo that's too coarse to tell the chips beside the thumbnails from the pills under the video.
- **`pageOfElement` is an estimate.** It reads background colors, text and the average color of images. It skips gradients, background images, borders and shadows.
- **In strong light everything can't be restored.** Colors then keep their order and share what the screen can show.

## Checking it with your own eyes

A screenshot can't show glare, since it happens in the room and in the eye. So the demo page says so, shows numbers instead, and has two tests at the bottom. Before either, set the screen, its white and the room on the page to match yours, and turn automatic brightness off so the screen holds still.

### The matching test: how strong a difference looks

Five matches, twice each, about four minutes. Each shows a gray you change with the arrow keys until it stands out from what it's on as much as a fixed one does. The gray's value isn't shown while you set it.

| Match | What it measures | Model on the MacBook Pro, lit room (pitch black to bright office) |
|---|---|---|
| Stripes of black and `#1b1b1b`, against a plain gray | Whether the screen shows its darkest grays as sRGB says | `#111111`. A 2.2 power panel gives about `#141414` |
| A fill on a black page, against `#f0f0f0` on a white page | The veil over black: stray light plus the floor | `#121212` (`#0b0b0b` to `#161616`) |
| The same two fills with a label on each | What a label does to its fill | The same as without |
| A fill in a black card inside a white page, against `#1c1c1c` on a black page | The light the white page throws over the card | `#303030` (`#393939` to `#2b2b2b`) |
| An 8 px square, against a large block of `#1c1c1c` | What being small costs | about `#222222` |

![One screen of the matching test: a white page with a black card, and in it the fill being matched](screenshots/viewing-light-match.png)

The page then shows each match beside the model's, fits the floor to the black-against-white match, and gives a block of text to copy and send back. These results are a script's made-up viewer, not a person's:

![The matching test's results: each match beside the model's, the fitted floor, and the text to send back](screenshots/viewing-light-match-results.png)

The fit is tested: a made-up viewer with a known floor is recovered on both screens ([`match.test.ts`](../src/demo/components/viewing/match.test.ts)).

What it can't tell apart:

- **The floor is everything the model's stray light doesn't explain.** Room light the settings leave out, a reflection of something bright behind you, a screen that shows dark grays darker than sRGB says, and an eye still adapted to something brighter all raise it alike. The stripes speak to the screen and the eye check to the room. The rest stays lumped together.
- **The light over the card is everything the white around it does**, in the eye's optics or after them. If the match implies more light than the model has, that could be more scatter than the CIE's average eye, blooming in the panel, or contrast between the card and the page that isn't light at all.
- **"As strong as" is a judgment.** Two people can mean different things by it. The two runs of each match start from opposite sides to show how wide yours is.
- **One step of an 8-bit gray near `#111111` is 0.4 L\*.** A match is good to about one step either way.

### The eye check: what you can only just see

It goes full screen and shows a square patch that you make stronger until you can only just see it. Four screens, twice each, about two minutes:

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

- The black-screen trial is the weakest. In a dark room the model expects a patch 3 times fainter than the dither can show, and eyes need many minutes to adapt that far. It's useful in a lit room.
- Setting a patch by hand gives higher thresholds than Adrian's lab observers had. I'd expect a `threshold` of 1.5 to 3, not 1.
- macOS color management sits between the page and the panel. It shouldn't move grays much, but it isn't checked.

## Gaps

- **Nobody has run either test on a real screen.** The tests drive them with made-up viewers. Until Mark runs the matching test, the floor rests on one rough pass of the tuner, and the YouTube result rests on the CIE's average eye.
- **"Barely distinguishable" is stronger than the model's "half as strong".** The model explains why dark mode's pills look weaker than light mode's on that page, and by how much on average. If they look nearly gone, something adds to it: a higher floor, a reflection, a dimmer screen, or the labels. The matching test's second and third trials say which.
- **The appearance scale rests on one person.** The cube root and the stray light are well founded. That they combine this way was checked against ten rows from one pair of eyes.
- **Nothing was measured with an instrument.** No luminance meter, no lux meter.
- **Two displays.** The presets are a 2021 16-inch MacBook Pro and a Studio Display, and the Studio Display's reflectance is assumed to be the MacBook's. A nano-texture panel reflects differently, and I found no measured figures for it.
- **Reflections are averaged.** The mirror term uses one brightness for "what's behind you". A real reflection is an image, with a bright window in one corner.
- **Chroma isn't modelled.** Stray light also washes out color.

## Sources

- **CIE total glare function:** CIE 135/1-1999, *Disability glare* (Vos and van den Berg). Equation as printed in T. J. T. P. van den Berg, L. Franssen, B. Kruijt and J. E. Coppens, "History of ocular straylight measurement: A review", *Zeitschrift für Medizinische Physik* 23 (2013), 6–20. I read the equation there. The same paper gives the simpler forms (`10/θ³ + [1 + (A/62.5)⁴] × 5/θ²` from 0.1° to 30°, and the age-adapted Stiles–Holladay `[1 + (A/70)⁴] × 10/θ²` from 3° to 30°) and the finding that pupil size doesn't matter.
- **Adrian's visibility model:** W. Adrian, "Visibility of targets: Model for calculation", *Lighting Research & Technology* 21 (1989), 181–188. Constants as printed in D. Kline, E. Kline and R. Kline, *Journal of Science and Technology in Lighting* 44 (2020), 25–33, [doi:10.2150/jstl.IEIJ200000640](https://doi.org/10.2150/jstl.IEIJ200000640). That paper prints the glare function's last term as `0.025 p`. Van den Berg's `0.0025 p` is the one used.
- **Lightness steps and thresholds:** P. Whittle, "Brightness, discriminability and the 'crispening effect'", *Vision Research* 32 (1992), 1493–1507 ([abstract](https://pubmed.ncbi.nlm.nih.gov/1455722)). D. Kane and M. Bertalmío, "A reevaluation of Whittle (1986, 1992) reveals the link between detection thresholds, discrimination thresholds, and brightness perception", *Journal of Vision* 19(1):16 (2019) ([paper](https://repositori.upf.edu/server/api/core/bitstreams/27db4c25-5351-426b-8b22-cabdfe6dd745/content)). I read the abstract of the first and the text of the second.
- **Apparent contrast above threshold:** J. J. Kulikowski, "Effective contrast constancy and linearity of contrast sensation", *Vision Research* 16 (1976), 1419–1431 ([record](https://scilit.com/publications/a7620426e3c969e61a7e50837aa02e9f)). I didn't read the paper. The rule as used here is how [later work](https://pmc.ncbi.nlm.nih.gov/articles/PMC8088232) states it.
- **hdr-CIELAB:** M. D. Fairchild and P.-H. Chen, "Brightness, lightness, and specifying color in high-dynamic-range scenes and images" (2011), as implemented in [colour-science](https://colour.readthedocs.io/en/v0.4.4/generated/colour.colorimetry.lightness_Fairchild2011.html).
- **sRGB reference viewing conditions:** IEC 61966-2-1:1999, as summarized on [Wikipedia](https://en.wikipedia.org/wiki/SRGB): 80 cd/m², 64 lux, 1% flare for encoding, and 200 lux with 5% flare as "typical".
- **The MacBook Pro:** Apple's technical specifications for the 16-inch MacBook Pro ([2021](https://support.apple.com/en-us/111901), [November 2023](https://support.apple.com/en-us/117737), [2024](https://support.apple.com/en-us/121554)): 16.2 inches, 3456 × 2234 at 254 pixels per inch, 1,000,000:1, SDR brightness 500 nits (2021), 600 (2023), up to 1000 outdoors (2024). RTINGS' review of the 2021 model: 1.91% total reflections, of which 0.18% indirect, and a 4 to 469 cd/m² SDR range. I read these from search-result tables, not the review page, which needs a login.
- **The Studio Display:** RTINGS' [review](https://www.rtings.com/monitor/reviews/apple/studio-display): native contrast 1,052:1, glossy, no local dimming. Read from search-result tables.
- **Design practice:** Radix Colors' [gray scales](https://radix-ui.com/colors/docs/palette-composition/scales).
- **Mark's rows and remarks:** the thread "Dark Mode Pill Background Contrast", 17 November 2026, which led to PRs #87 and #93.
