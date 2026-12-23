import { describe, expect, it } from "vitest";
import { lightness, luminance, toOklab } from "../core/color";
import {
  autoBrightness,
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
    expect(seen.steps / seen.intended).toBeGreaterThan(0.97);
    expect(seen.steps / seen.intended).toBeLessThan(1.03);
  });

  it("hardly changes on a white page until the screen is outside", () => {
    const steps = (room: keyof typeof rooms) => viewing(scene(rooms[room], light)).visibility(lightPill).steps;
    expect(steps("bright office") / steps("pitch black")).toBeGreaterThan(0.95);
    expect(steps("outside, shade") / steps("pitch black")).toBeGreaterThan(0.7);
    expect(steps("outside, sun") / steps("pitch black")).toBeLessThan(0.65);
  });

  it("falls with every bit of room light on a dark page", () => {
    const steps = (Object.keys(rooms) as (keyof typeof rooms)[]).map((room) => viewing(scene(rooms[room], dark)).visibility(darkPill).steps);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1]);
    // In the dark the pill is far more visible than intended, and in shade it's nearly gone.
    const [black, , , , shade, sun] = steps;
    const { intended } = viewing(scene(rooms["pitch black"], dark)).visibility(darkPill);
    expect(black).toBeGreaterThan(2 * intended);
    expect(shade).toBeLessThan(intended / 4);
    expect(sun).toBeLessThan(1);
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
    expect(at(10).visibility(hairline).steps).toBeLessThan(line.steps / 2);
  });

  it("is the same for a detail and its background swapped, when both are large", () => {
    const model = viewing(scene(rooms["lit room"], uniformPage(0.2)));
    const a = model.visibility({ color: "#777777", background: "#444444", width: 200, height: 200 });
    const b = model.visibility({ color: "#444444", background: "#777777", width: 200, height: 200 });
    expect(a.steps / b.steps).toBeGreaterThan(0.85);
    expect(a.steps / b.steps).toBeLessThan(1.15);
  });

  it("falls further with carry-over, for details darker than the page", () => {
    const page = pageOfBoxes([{ x: 600, y: 400, width: 500, height: 300, color: [0.067, 0.067, 0.067] }], { width: 1728, height: 1117 });
    const detail = { color: "#1c1c1c", background: "#111111", width: 90, height: 32, x: 850 / 1728, y: 550 / 1117 };
    const settled = viewing(scene(rooms["pitch black"], page)).visibility(detail);
    const glancing = viewing(scene(rooms["pitch black"], page, { viewer: { ...typicalViewer, carryover: 1 / 3 } })).visibility(detail);
    expect(glancing.steps).toBeLessThan(settled.steps / 1.5);
    expect(glancing.light.adapted).toBeGreaterThan(glancing.light.total);
    expect(settled.light.adapted).toBe(settled.light.total);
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
    expect(check.steps).toBeCloseTo(result.steps, 9);
    expect(check.steps).toBeGreaterThanOrEqual(result.intended * 0.98);
    // No further than it needs: one code value back falls short.
    const value = parseInt(result.color.slice(1, 3), 16) - 1;
    const less = `#${value.toString(16).padStart(2, "0").repeat(3)}`;
    expect(model.visibility({ ...darkPill, color: less }).steps).toBeLessThan(result.intended);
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
          `pill ${model.visibility(pill).steps.toFixed(1)} of ${seen.intended.toFixed(1)} → ${seen.color}`,
          `hairline ${model.visibility({ ...pill, width: 300, height: 1 }).steps.toFixed(1)} of ${line.intended.toFixed(1)} → ${line.color}${line.restored ? "" : " (not enough)"}`,
        ].join(" | ");
      }),
    );
    expect(table).toMatchSnapshot();
  });
});
