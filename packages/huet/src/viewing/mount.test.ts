// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { lightness, luminance } from "../core/color";
import { mountTheme } from "../core/dom";
import { resolveTheme, type Theme } from "../core/theme";
import { compensator, macBookPro16, rooms, typicalViewer, uniformPage } from "./index";

const base: Theme = { neutral: ["#000000", "#ffffff"] };
const shade = compensator({
  display: macBookPro16,
  room: rooms["outside, shade"],
  viewer: typicalViewer,
  page: uniformPage(luminance("#000000")),
});

describe("mountTheme's viewing option", () => {
  it("adjusts what it writes, stays on across updates, and turns off again", () => {
    const root = document.createElement("div");
    document.body.append(root);
    root.innerHTML = '<div class="huet-bg-5"><span class="huet-text-60">Share</span><hr class="huet-border-20"></div>';
    const pill = root.querySelector("div")!, label = root.querySelector("span")!;
    const fill = () => pill.style.getPropertyValue("--huet-background");
    const text = () => label.style.getPropertyValue("--huet-relative-text");
    const plain = resolveTheme(base, { background: 0 });
    const plainFill = plain.step(plain.root, 5), plainText = plain.step(plainFill, 60).hex;

    const mount = mountTheme(root, base, { background: 0 });
    expect(fill()).toBe(plainFill.hex);
    expect(text()).toBe(plainText);

    mount.update(base, { viewing: shade });
    expect(root.style.getPropertyValue("--huet-background")).toBe("#000000");
    expect(lightness(fill())).toBeGreaterThan(lightness(plainFill.hex) + 0.05);
    // The label is worked out on the fill that's shown, and stays lighter than it.
    expect(lightness(text())).toBeGreaterThan(lightness(fill()) + 0.3);
    const lifted = fill();

    // Another update keeps the adjustment without being told again.
    mount.update(base, { background: 0 });
    expect(fill()).toBe(lifted);

    mount.update(base, { viewing: null });
    expect(fill()).toBe(plainFill.hex);
    expect(text()).toBe(plainText);
    mount.destroy();
    root.remove();
  });
});
