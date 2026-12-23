import { describe, expect, it } from "vitest";
import { lightness, luminance, toOklab } from "../core/color";
import { themeCss } from "../core/css";
import { resolveTheme } from "../core/theme";
import { themes } from "../core/themes";
import {
  autoBrightness,
  compensator,
  macBookPro16,
  pageOfBoxes,
  rooms,
  srgbReference,
  typicalViewer,
  uniformPage,
  viewing,
  type Detail,
  type Page,
  type Room,
  type Scene,
} from "./index";

const scene = (room: Room, page: Page, changes: Partial<Scene> = {}): Scene => ({
  display: { ...macBookPro16, white: 250 },
  room,
  viewer: typicalViewer,
  page,
  ...changes,
});
const dark = uniformPage(luminance("#000000")), light = uniformPage(1);
/** A `huet-bg-5` pill: five L* from the page on either side. */
const darkPill: Detail = { color: "#111111", background: "#000000", width: 90, height: 32 };
const lightPill: Detail = { color: "#f0f0f0", background: "#ffffff", width: 90, height: 32 };

describe("where the light comes from", () => {
  it("sums to the total", () => {
    const page = pageOfBoxes([{ x: 0, y: 0, width: 800, height: 1117, color: [0, 0, 0] }], { width: 1728, height: 1117 });
    const at = viewing(scene(rooms["bright office"], page)).light("#222222", 0.3, 0.4);
    expect(at.surface + at.leak + at.reflected + at.pageGlare + at.roomGlare).toBeCloseTo(at.total, 9);
    expect(at.flare).toBeCloseTo((at.total - at.surface) / 250, 9);
  });

  it("leaves a uniform field as it is: the eye scatters as much in as out", () => {
    // A white page at 250 cd/m², in a room whose surfaces are as bright as the page, on glass that reflects nothing.
    const room = { illuminance: 250 * Math.PI, surround: 1, behind: 0 };
    const at = viewing(scene(room, light, { display: { ...macBookPro16, white: 250, diffuse: 0, specular: 0 } })).light("#ffffff");
    expect(at.total).toBeCloseTo(250, 0);
  });

  it("is only the panel's leak on a black page in a black room", () => {
    const at = viewing(scene(rooms["pitch black"], dark)).light("#000000");
    // All but the 2% of the eye's light that comes from the dark room around the screen
    expect(at.total / 250e-6).toBeGreaterThan(0.95);
    expect(at.total / 250e-6).toBeLessThanOrEqual(1);
    const lcd = viewing(scene(rooms["pitch black"], dark, { display: { ...macBookPro16, white: 250, black: 1 / 1200 } })).light("#000000");
    expect(lcd.flare).toBeCloseTo(1 / 1200, 4);
  });

  it("reflects the room off the glass: scattered light plus a mirror image of what's behind you", () => {
    const office = rooms["bright office"];
    const at = viewing(scene(office, dark)).light("#000000");
    expect(at.reflected).toBeCloseTo(((0.0018 + 0.0173 * office.behind) * office.illuminance) / Math.PI, 1);
    const window = viewing(scene({ ...office, behind: 10 }, dark)).light("#000000");
    expect(window.reflected).toBeGreaterThan(8 * at.reflected);
  });

  it("scatters the page's bright parts onto its dark ones, less with distance", () => {
    // A white left half and a black right half
    const page = pageOfBoxes([{ x: 864, y: 0, width: 864, height: 1117, color: [0, 0, 0] }], { width: 1728, height: 1117 });
    const model = viewing(scene(rooms["pitch black"], page));
    const glare = [0.52, 0.56, 0.65, 0.8, 0.95].map((x) => model.light("#000000", x, 0.5).pageGlare);
    for (let i = 1; i < glare.length; i++) expect(glare[i]).toBeLessThan(glare[i - 1]);
    // A degree from the edge it's a few percent of white, and far away a fraction of a percent.
    expect(glare[0] / 250).toBeGreaterThan(0.02);
    expect(glare[0] / 250).toBeLessThan(0.08);
    expect(glare[4] / 250).toBeLessThan(0.006);
    // On the white half, the dark half takes light away.
    expect(model.light("#ffffff", 0.45, 0.5).pageGlare).toBeLessThan(0);
  });

  it("scatters more in an older eye", () => {
    const page = pageOfBoxes([{ x: 864, y: 0, width: 864, height: 1117, color: [0, 0, 0] }], { width: 1728, height: 1117 });
    const at = (age: number) => viewing(scene(rooms["pitch black"], page, { viewer: { ...typicalViewer, age } })).light("#000000", 0.6, 0.5);
    expect(at(70).pageGlare).toBeGreaterThan(1.5 * at(25).pageGlare);
  });

  it("guesses a brightness for the room", () => {
    expect(autoBrightness(0)).toBe(40);
    expect(autoBrightness(500)).toBeCloseTo(279, 0);
    expect(autoBrightness(60000)).toBe(500);
    expect(autoBrightness(60000, { brightest: 1000 })).toBe(1000);
  });
});

describe("how visible a detail is", () => {
  it("is what was intended under the reference conditions", () => {
    // sRGB's reference: 80 cd/m², with 1% flare from the room.
    const reference = scene({ illuminance: (0.8 * Math.PI) / (0.0018 + 0.0173 * 0.5), surround: 0, behind: 0.5 }, dark, {
      display: { ...macBookPro16, white: 80 },
    });
    const seen = viewing(reference).visibility(darkPill);
    expect(seen.light.flare).toBeCloseTo(srgbReference.flare, 3);
    expect(seen.strength / seen.intended).toBeGreaterThan(0.97);
    expect(seen.strength / seen.intended).toBeLessThan(1.03);
  });

  it("is in L* points: a fill five L* from a white page looks about that strong", () => {
    const seen = viewing(scene(rooms["lit room"], light)).visibility(lightPill);
    // Less than 5.2, because the eye's optics spread a tenth of a pill's light off it
    expect(seen.kept).toBeGreaterThan(0.85);
    expect(seen.strength).toBeGreaterThan(4);
    expect(seen.strength).toBeLessThan(5.2);
  });

  it("hardly changes on a white page until the screen is outside", () => {
    for (const key of ["steps", "strength"] as const) {
      const seen = (room: keyof typeof rooms) => viewing(scene(rooms[room], light)).visibility(lightPill)[key];
      expect(seen("bright office") / seen("pitch black")).toBeGreaterThan(0.95);
      expect(seen("outside, shade") / seen("pitch black")).toBeGreaterThan(0.7);
      expect(seen("outside, sun") / seen("pitch black")).toBeLessThan(0.65);
    }
  });

  it("falls with every bit of room light on a dark page", () => {
    const seen = (Object.keys(rooms) as (keyof typeof rooms)[]).map((room) => viewing(scene(rooms[room], dark)).visibility(darkPill));
    for (let i = 1; i < seen.length; i++) {
      expect(seen[i].steps).toBeLessThan(seen[i - 1].steps);
      expect(seen[i].strength).toBeLessThan(seen[i - 1].strength);
    }
    // In the dark the pill looks stronger than intended. In an office it's about as intended, and in shade nearly gone.
    const [black, , , office, shade, sun] = seen;
    expect(black.strength).toBeGreaterThan(1.5 * black.intended);
    expect(office.strength / office.intended).toBeGreaterThan(0.85);
    expect(office.strength / office.intended).toBeLessThan(1.25);
    expect(shade.strength).toBeLessThan(shade.intended / 4);
    // Under one step it can't be seen, so it has no strength.
    expect(sun.steps).toBeLessThan(1);
    expect(sun.strength).toBe(0);
  });

  it("is weaker on black than on white for the same L* step, under the reference conditions", () => {
    // 1% flare is past L*'s toe, where the cube root is steeper than L* allows for.
    const model = viewing(scene(rooms["lit room"], dark));
    const onBlack = model.visibility(darkPill).intended, onWhite = model.visibility(lightPill).intended;
    expect(onBlack / onWhite).toBeGreaterThan(0.6);
    expect(onBlack / onWhite).toBeLessThan(0.8);
  });

  it("falls for a dark detail when the rest of the page is white, in any room", () => {
    // A dark card in a white page, and the same card in a dark page
    const card = { x: 600, y: 400, width: 500, height: 300, color: [0.067, 0.067, 0.067] as const };
    const size = { width: 1728, height: 1117 };
    const detail = { color: "#1c1c1c", background: "#111111", width: 90, height: 32, x: 850 / 1728, y: 550 / 1117 };
    const inWhite = viewing(scene(rooms["pitch black"], pageOfBoxes([card], size))).visibility(detail);
    const inDark = viewing(scene(rooms["pitch black"], pageOfBoxes([card], size, [0, 0, 0]))).visibility(detail);
    expect(inWhite.light.flare).toBeGreaterThan(0.01);
    expect(inDark.light.flare).toBeLessThan(0.001);
    expect(inWhite.steps).toBeLessThan(inDark.steps / 1.5);
    expect(inWhite.strength).toBeLessThan(inDark.strength / 1.5);
    expect(inWhite.intended).toBeCloseTo(inDark.intended, 9);
    // Nearer the card's edge there's more of the white page's light.
    const edge = viewing(scene(rooms["pitch black"], pageOfBoxes([card], size))).visibility({ ...detail, x: 615 / 1728, y: 415 / 1117 });
    expect(edge.light.flare).toBeGreaterThan(2 * inWhite.light.flare);
  });

  it("is lower for a hairline than for a fill of the same colors, and lower still on a dim screen", () => {
    const hairline = { ...darkPill, width: 300, height: 1 };
    const at = (white: number) => viewing(scene(rooms.dim, dark, { display: { ...macBookPro16, white } }));
    const fill = at(250).visibility(darkPill), line = at(250).visibility(hairline);
    expect(line.size).toBeLessThan(fill.size / 4);
    expect(line.steps).toBeLessThan(fill.steps / 2);
    // The eye's optics spread most of a hairline's light off it.
    expect(line.kept).toBeLessThan(fill.kept / 2);
    expect(line.strength).toBeLessThan(fill.strength / 1.7);
    expect(at(10).visibility(hairline).steps).toBeLessThan(line.steps / 2);
  });

  it("is the same for a detail and its background swapped, when both are large", () => {
    const model = viewing(scene(rooms["lit room"], uniformPage(0.2)));
    const a = model.visibility({ color: "#777777", background: "#444444", width: 200, height: 200 });
    const b = model.visibility({ color: "#444444", background: "#777777", width: 200, height: 200 });
    expect(a.steps / b.steps).toBeGreaterThan(0.85);
    expect(a.steps / b.steps).toBeLessThan(1.15);
  });

  it("falls with the eye's floor for the darkest colors, and not for light ones", () => {
    const at = (floor: number, page: Page) => viewing(scene(rooms.dim, page, { viewer: { ...typicalViewer, floor } }));
    expect(at(0.02, dark).visibility(darkPill).strength).toBeLessThan(at(0.003, dark).visibility(darkPill).strength / 1.8);
    expect(at(0.02, light).visibility(lightPill).strength / at(0.003, light).visibility(lightPill).strength).toBeGreaterThan(0.98);
    // What can be detected doesn't depend on it.
    expect(at(0.02, dark).visibility(darkPill).steps).toBeCloseTo(at(0.003, dark).visibility(darkPill).steps, 9);
  });
});

describe("the color that looks a given strength", () => {
  it("is the detail's own luminance for the strength it has", () => {
    const model = viewing(scene(rooms["lit room"], dark));
    const seen = model.visibility(darkPill);
    expect(model.level(seen.strength, darkPill)).toBeCloseTo(luminance(darkPill.color), 6);
    const onWhite = viewing(scene(rooms["lit room"], light));
    expect(onWhite.level(onWhite.visibility(lightPill).strength, lightPill, false)).toBeCloseTo(luminance(lightPill.color), 6);
  });
  it("is further from black the more stray light there is", () => {
    const need = (room: keyof typeof rooms) => viewing(scene(rooms[room], dark)).level(4, darkPill);
    expect(need("pitch black")).toBeLessThan(need("lit room"));
    expect(need("lit room")).toBeLessThan(need("bright office"));
    expect(need("bright office")).toBeLessThan(need("outside, shade"));
  });
  it("stops at white or black when nothing looks that strong", () => {
    expect(viewing(scene(rooms["outside, sun"], dark)).level(90, darkPill)).toBe(1);
    expect(viewing(scene(rooms["lit room"], light)).level(200, lightPill, false)).toBe(0);
  });
});

describe("the faintest detail that shows", () => {
  const size = { width: 64, height: 64 };
  it("is under 1% of white on a white page, and a small part of that on a black one in the dark", () => {
    const onWhite = viewing(scene(rooms["pitch black"], uniformPage(1))).faintest(1, size, false);
    const onBlack = viewing(scene(rooms["pitch black"], uniformPage(0))).faintest(0, size);
    expect(onWhite).toBeGreaterThan(0.001);
    expect(onWhite).toBeLessThan(0.01);
    expect(onBlack).toBeLessThan(onWhite / 100);
  });
  it("grows with stray light, with the viewer's threshold, and for smaller details", () => {
    const dark = viewing(scene(rooms["pitch black"], uniformPage(0))).faintest(0, size);
    const office = viewing(scene(rooms["bright office"], uniformPage(0)));
    expect(office.faintest(0, size)).toBeGreaterThan(dark * 10);
    expect(office.faintest(0, { width: 1, height: 64 })).toBeGreaterThan(office.faintest(0, size) * 2);
    const strict = viewing(scene(rooms["bright office"], uniformPage(0), { viewer: { ...typicalViewer, threshold: 2 } }));
    expect(strict.faintest(0, size) / office.faintest(0, size)).toBeCloseTo(2, 0);
  });
});

describe("compensation", () => {
  it("keeps a color that's already as visible as intended", () => {
    const result = viewing(scene(rooms["pitch black"], dark)).compensate(darkPill);
    expect(result.color).toBe(darkPill.color);
    expect(result.restored).toBe(true);
  });

  it("moves a detail away from its background until it's as visible as intended", () => {
    const model = viewing(scene(rooms["outside, shade"], dark, { display: { ...macBookPro16, white: 500 } }));
    const result = model.compensate(darkPill);
    expect(result.restored).toBe(true);
    expect(lightness(result.color)).toBeGreaterThan(lightness(darkPill.color) + 0.1);
    const check = model.visibility({ ...darkPill, color: result.color });
    expect(check.strength).toBeCloseTo(result.strength, 9);
    expect(check.strength).toBeGreaterThanOrEqual(result.intended * 0.98);
    // No further than it needs: one code value back falls short.
    const value = parseInt(result.color.slice(1, 3), 16) - 1;
    const less = `#${value.toString(16).padStart(2, "0").repeat(3)}`;
    expect(model.visibility({ ...darkPill, color: less }).strength).toBeLessThan(result.intended);
  });

  it("moves dark details darker on a light background", () => {
    const model = viewing(scene(rooms["outside, sun"], light, { display: { ...macBookPro16, white: 500 } }));
    const result = model.compensate(lightPill);
    expect(lightness(result.color)).toBeLessThan(lightness(lightPill.color));
    expect(result.restored).toBe(true);
  });

  it("needs far less on a white page than on a black one", () => {
    const sun = (page: Page) => viewing(scene(rooms["outside, sun"], page, { display: { ...macBookPro16, white: 500 } }));
    const onWhite = Math.abs(lightness(sun(light).compensate(lightPill).color) - lightness(lightPill.color));
    const onBlack = Math.abs(lightness(sun(dark).compensate(darkPill).color) - lightness(darkPill.color));
    expect(onBlack).toBeGreaterThan(5 * onWhite);
  });

  it("says when even white isn't enough", () => {
    const model = viewing(scene(rooms["outside, sun"], dark, { display: { ...macBookPro16, white: 100 } }));
    const result = model.compensate({ color: "#e4e4e4", background: "#000000", width: 8, height: 1.5 });
    expect(result.restored).toBe(false);
    expect(result.color).toBe("#ffffff");
  });

  it("keeps a color's hue, and a gray gray", () => {
    const model = viewing(scene(rooms["outside, shade"], dark, { display: { ...macBookPro16, white: 500 } }));
    const blue = model.compensate({ color: "#10203a", background: "#000000", width: 90, height: 32 });
    const hue = (hex: string) => Math.atan2(toOklab(hex)[2], toOklab(hex)[1]);
    expect(Math.abs(hue(blue.color) - hue("#10203a"))).toBeLessThan(0.08);
    expect(model.compensate(darkPill).color).toMatch(/^#(..)\1\1$/);
  });

  it("can aim for a share of what was intended", () => {
    const model = viewing(scene(rooms["outside, shade"], dark, { display: { ...macBookPro16, white: 500 } }));
    const full = model.compensate(darkPill), half = model.compensate(darkPill, 0.5);
    expect(lightness(half.color)).toBeLessThan(lightness(full.color));
    expect(lightness(half.color)).toBeGreaterThan(lightness(darkPill.color));
    expect(half.strength / half.intended).toBeGreaterThan(0.49);
    expect(half.strength / half.intended).toBeLessThan(0.56);
  });

  it("restores toward the reference it's given", () => {
    const at = (flare: number) =>
      viewing(scene(rooms["bright office"], dark, { reference: { white: 80, flare } })).compensate(darkPill);
    // Colors chosen for a flare-free reference were meant to be more visible, so they need more.
    expect(lightness(at(0.001).color)).toBeGreaterThan(lightness(at(0.03).color));
  });
});

describe("each room, on the 16-inch MacBook Pro at the brightness it would pick", () => {
  it("gives these numbers (docs/viewing-light.md quotes them)", () => {
    const pages = { "dark page": [dark, darkPill], "white page": [light, lightPill] } as const;
    const table = (Object.keys(rooms) as (keyof typeof rooms)[]).flatMap((room) =>
      Object.entries(pages).map(([name, [page, pill]]) => {
        const white = Math.round(autoBrightness(rooms[room].illuminance));
        const model = viewing(scene(rooms[room], page, { display: { ...macBookPro16, white } }));
        const seen = model.compensate(pill);
        const line = model.compensate({ ...pill, width: 300, height: 1 });
        const percent = (value: number) => `${((100 * value) / white).toFixed(2)}%`;
        return [
          room, `${white} nits`, name,
          `flare ${(100 * seen.light.flare).toFixed(2)}%`,
          `glass ${percent(seen.light.reflected)}`,
          `page ${percent(seen.light.pageGlare)}`,
          `room ${percent(seen.light.roomGlare)}`,
          `pill ${model.visibility(pill).strength.toFixed(2)} of ${seen.intended.toFixed(2)} L*, ${model.visibility(pill).steps.toFixed(1)} steps → ${seen.color}`,
          `hairline ${model.visibility({ ...pill, width: 300, height: 1 }).strength.toFixed(2)} of ${line.intended.toFixed(2)} L*, ${model.visibility({ ...pill, width: 300, height: 1 }).steps.toFixed(1)} steps → ${line.color}${line.restored ? "" : " (not enough)"}`,
        ].join(" | ");
      }),
    );
    expect(table).toMatchSnapshot();
  });
});

describe("a theme adjusted for viewing", () => {
  const shade = (background: string) =>
    compensator(scene(rooms["outside, shade"], uniformPage(luminance(background)), { display: { ...macBookPro16, white: 500 } }));

  it("changes nothing unless asked", () => {
    expect(themeCss(themes.Base, { background: 0, viewing: null })).toBe(themeCss(themes.Base, { background: 0 }));
    expect(themeCss(themes.Base, { background: 0, viewing: (color) => color })).toBe(themeCss(themes.Base, { background: 0 }));
  });

  it("changes nothing where colors are already as visible as intended", () => {
    const plain = resolveTheme(themes.Base, { background: 0 });
    const dark = compensator(scene(rooms["pitch black"], uniformPage(luminance(plain.background))));
    const seen = resolveTheme(themes.Base, { background: 0, viewing: dark });
    for (const amount of [5, 10, 20, 50, 100]) expect(seen.step(seen.root, amount).hex).toBe(plain.step(plain.root, amount).hex);
    expect(seen.tokensOn(seen.root)).toEqual(plain.tokensOn(plain.root));
  });

  it("lifts a dark theme's steps and roles in bright surroundings, and keeps them in order", () => {
    const plain = resolveTheme(themes.Base, { background: 0 });
    const seen = resolveTheme(themes.Base, { background: 0, viewing: shade(plain.background) });
    expect(seen.background).toBe(plain.background);
    const amounts = [5, 10, 20, 30, 50, 80, 95];
    const steps = amounts.map((amount) => seen.step(seen.root, amount).hex);
    amounts.forEach((amount, i) => {
      expect(lightness(steps[i]), `huet-bg-${amount}`).toBeGreaterThan(lightness(plain.step(plain.root, amount).hex));
      if (i) expect(lightness(steps[i])).toBeGreaterThan(lightness(steps[i - 1]));
    });
    const roles = seen.tokensOn(seen.root), before = plain.tokensOn(plain.root);
    expect(lightness(roles.border)).toBeGreaterThan(lightness(before.border));
    expect(lightness(roles.muted)).toBeGreaterThan(lightness(before.muted));
    // Muted text doesn't catch up with the text it's meant to sit under.
    expect(lightness(roles.foreground)).toBeGreaterThan(lightness(roles.muted) + 0.05);
    expect(roles.background).toBe(before.background);
  });

  it("works from the surface that's shown: steps inside a lifted card are lifted from it", () => {
    const plain = resolveTheme(themes.Base, { background: 0 });
    const seen = resolveTheme(themes.Base, { background: 0, viewing: shade(plain.background) });
    const card = seen.step(seen.root, 10), inside = seen.step(card, 10);
    expect(lightness(inside.hex)).toBeGreaterThan(lightness(card.hex));
    expect(lightness(seen.tokensOn(card, seen.root).foreground)).toBeGreaterThan(lightness(card.hex) + 0.4);
  });

  it("barely moves a light theme indoors", () => {
    const plain = resolveTheme(themes.Base, { background: 1 });
    const office = compensator(scene(rooms["bright office"], uniformPage(1)));
    const seen = resolveTheme(themes.Base, { background: 1, viewing: office });
    for (const amount of [5, 10, 20, 50])
      expect(Math.abs(lightness(seen.step(seen.root, amount).hex) - lightness(plain.step(plain.root, amount).hex))).toBeLessThan(0.01);
  });

  it("judges each background where the page is like it: a dark block in a white page", () => {
    const block = { x: 1100, y: 100, width: 500, height: 300, color: [0.1, 0.1, 0.1] as const };
    const shown = scene(rooms["lit room"], pageOfBoxes([block], { width: 1728, height: 1117 }));
    const [fill, surface] = ["#2e2e2e", "#1a1a1a"];
    const anywhere = lightness(compensator(shown)(fill, surface));
    const inBlock = lightness(compensator(shown, { x: 1350 / 1728, y: 250 / 1117 })(fill, surface));
    const inWhite = lightness(compensator(shown, { x: 0.3, y: 0.7 })(fill, surface));
    // A dark surface out in the white would be flooded, and need far more.
    expect(inWhite).toBeGreaterThan(inBlock + 0.03);
    expect(Math.abs(anywhere - inBlock)).toBeLessThan(Math.abs(anywhere - inWhite) / 2);
  });

  it("reaches the CSS a server writes", () => {
    const plain = resolveTheme(themes.Base, { background: 0 });
    const css = themeCss(themes.Base, { background: 0, viewing: shade(plain.background) });
    expect(css).not.toBe(themeCss(themes.Base, { background: 0 }));
    expect(css).toContain("--huet-background: #000000");
  });
});
