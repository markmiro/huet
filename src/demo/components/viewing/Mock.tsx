import { forwardRef, type CSSProperties, type ReactNode } from "react";
import type { ResolvedTheme } from "huet/internal";

/*
  A made-up video page, drawn straight from a resolved theme instead of Huet
  classes, so the same markup can be shown twice with two sets of colors. It
  stands for a page that fills the screen: lengths are in `u`, 1/864 of its
  width. Every part the model can measure carries its two colors in
  data-detail attributes.
*/

/** What each kind of detail paints, in CSS pixels on the full-size page. */
export const detailSizes = {
  fill: [90, 32],
  text: [1.5, 8],
  line: [1, 200],
} as const;
export type DetailKind = keyof typeof detailSizes;

export const detailNames = {
  pill: "Pill fill (huet-bg-5)",
  card: "Card fill (huet-bg-5)",
  thumb: "Thumbnail fill (huet-bg-10)",
  border: "Hairline border",
  muted: "Muted text",
  text: "Text",
  inset: "Fill inside the contrasting block",
} as const;
export type DetailKey = keyof typeof detailNames;

const u = (n: number) => `calc(${n} * var(--u))`;
/** A picture's colors: fixed, as a photo's would be. */
const sky = "#a9d4ff", sun = "#fff4c2", hill = "#74b86a", cloud = "#ffffff";

interface Props {
  theme: ResolvedTheme;
  /** A bright picture where the video would be. */
  media: boolean;
  /** A block on the far side of the ramp from the page: dark on a light page, light on a dark one. */
  block: boolean;
  selected?: DetailKey;
  onSelect?: (key: DetailKey) => void;
  label: string;
  /** A CSS filter over everything, for the simulated view. */
  filter?: string;
}

const Mock = forwardRef<HTMLDivElement, Props>(function Mock({ theme, media, block, selected, onSelect, label, filter }, ref) {
  const root = theme.root, on = theme.tokensOn(root);
  const bar = theme.step(root, 5), onBar = theme.tokensOn(bar, root);
  const pill = theme.step(root, 5), onPill = theme.tokensOn(pill, root);
  const card = theme.step(root, 5), onCard = theme.tokensOn(card, root);
  const thumb = theme.step(root, 10);
  const inverse = theme.step(root, 90), onInverse = theme.tokensOn(inverse, root);
  const inset = theme.step(inverse, 10), onInset = theme.tokensOn(inset, inverse);

  /** Props for an element that's a detail the model can measure: `color` on `background`. */
  const detail = (key: DetailKey, kind: DetailKind, color: string, background: string, style: CSSProperties) => ({
    "data-detail": key,
    "data-kind": kind,
    "data-color": color,
    "data-background": background,
    onClick: onSelect && (() => onSelect(key)),
    style: { ...style, cursor: onSelect ? "pointer" : undefined, outline: selected === key ? `2px solid ${on.blue}` : undefined, outlineOffset: 2 },
  });
  const text = (size: number, color: string, weight = 400): CSSProperties => ({ fontSize: u(size), lineHeight: 1.3, color, fontWeight: weight });
  const Line = ({ children, style }: { children: ReactNode; style: CSSProperties }) => <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...style }}>{children}</div>;

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      style={{
        // One u is 1/864 of the mock's width.
        containerType: "inline-size",
        aspectRatio: "1728 / 1117",
        background: root.hex,
        overflow: "hidden",
        filter,
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
      }}
    >
      <div style={{ ["--u" as string]: "calc(100cqw / 864)", height: "100%", display: "flex", flexDirection: "column" }}>
        <header style={{ background: bar.hex, borderBottom: `1px solid ${onBar.border}`, display: "flex", alignItems: "center", gap: u(16), padding: `${u(10)} ${u(20)}` }}>
          <div style={text(16, onBar.foreground, 700)}>Watch</div>
          <div {...detail("border", "line", on.border, root.hex, { flex: "0 1 40%", marginLeft: "auto", marginRight: "auto", background: root.hex, border: `1px solid ${on.border}`, borderRadius: u(99), padding: `${u(6)} ${u(14)}`, ...text(12, on.muted) })}>
            Search
          </div>
          <div style={{ width: u(26), height: u(26), borderRadius: "50%", background: theme.step(bar, 20).hex }} />
        </header>
        <div style={{ flex: 1, minHeight: 0, display: "flex", gap: u(20), padding: u(20) }}>
          <main style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: u(12) }}>
            {media ? (
              <div style={{ flex: "1 1 0", minHeight: 0, borderRadius: u(10), overflow: "hidden", background: sky, position: "relative" }}>
                <div style={{ position: "absolute", right: "12%", top: "14%", width: "13%", aspectRatio: "1", borderRadius: "50%", background: sun }} />
                <div style={{ position: "absolute", left: "10%", top: "22%", width: "26%", height: "13%", borderRadius: u(99), background: cloud }} />
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "30%", background: hill }} />
              </div>
            ) : (
              <div style={{ flex: "1 1 0", minHeight: 0, borderRadius: u(10), background: thumb.hex, display: "grid", placeItems: "center" }}>
                <div style={{ width: 0, height: 0, borderLeft: `${u(22)} solid ${on.muted}`, borderTop: `${u(14)} solid transparent`, borderBottom: `${u(14)} solid transparent` }} />
              </div>
            )}
            <div {...detail("text", "text", on.foreground, root.hex, text(17, on.foreground, 600))}>
              How light gets everywhere
            </div>
            <div style={{ display: "flex", gap: u(8), alignItems: "center" }}>
              {["Share", "Download", "Clip"].map((name, i) => {
                const style = { background: pill.hex, borderRadius: u(99), padding: `${u(7)} ${u(16)}`, ...text(12, onPill.foreground, 500) };
                return (
                  <div key={name} {...(i === 0 ? detail("pill", "fill", pill.hex, root.hex, style) : { style })}>
                    {name}
                  </div>
                );
              })}
              <div style={{ marginLeft: "auto", ...text(12, on.muted) }}>12K views</div>
            </div>
            <div {...detail("card", "fill", card.hex, root.hex, { background: card.hex, borderRadius: u(10), padding: `${u(10)} ${u(14)}` })}>
              <Line style={text(12, onCard.foreground, 600)}>Published last week</Line>
              <div {...detail("muted", "text", onCard.muted, card.hex, text(12, onCard.muted))}>
                A page lights the room, the glass and the inside of your eye.
              </div>
            </div>
          </main>
          <aside style={{ flex: "0 0 34%", minWidth: 0, display: "flex", flexDirection: "column", gap: u(10) }}>
            {block && (
              <div style={{ background: inverse.hex, borderRadius: u(10), padding: u(12), display: "flex", flexDirection: "column", gap: u(8) }}>
                <Line style={{ ...text(11, onInverse.muted), fontFamily: "ui-monospace, monospace" }}>build #214 · 38 s</Line>
                <div style={{ display: "flex", gap: u(6) }}>
                  <div {...detail("inset", "fill", inset.hex, inverse.hex, { background: inset.hex, borderRadius: u(6), padding: `${u(5)} ${u(10)}`, ...text(11, onInset.foreground) })}>
                    Logs
                  </div>
                  <div style={{ background: inset.hex, borderRadius: u(6), padding: `${u(5)} ${u(10)}`, ...text(11, onInset.foreground) }}>Retry</div>
                </div>
                <div style={{ borderTop: `1px solid ${onInverse.border}`, paddingTop: u(8), ...text(11, onInverse.foreground), fontFamily: "ui-monospace, monospace" }}>
                  <Line style={{}}>✓ 205 tests passed</Line>
                </div>
              </div>
            )}
            {["Stray light, explained", "Why dark mode fades outdoors", "A short history of glare", "Reading in the sun"].slice(0, block ? 3 : 4).map((title, i) => {
              const style = { flex: "0 0 38%", aspectRatio: "16 / 9", borderRadius: u(6), background: thumb.hex };
              return (
              <div key={title} style={{ display: "flex", gap: u(10), paddingBottom: u(10), borderBottom: `1px solid ${on.border}` }}>
                <div {...(i === 0 ? detail("thumb", "fill", thumb.hex, root.hex, style) : { style })} />
                <div style={{ minWidth: 0 }}>
                  <Line style={text(12, on.foreground, 600)}>{title}</Line>
                  <Line style={text(11, on.muted)}>{[8, 21, 5, 13][i]}K views</Line>
                </div>
              </div>
              );
            })}
          </aside>
        </div>
      </div>
    </div>
  );
});

export default Mock;

/** A detail as the mock drew it. */
export interface Drawn {
  key: DetailKey;
  kind: DetailKind;
  color: string;
  background: string;
  /** Its middle, from 0 to 1 across and down the mock. */
  x: number;
  y: number;
}

/** The details a mock drew, by key. */
export function drawnDetails(mock: HTMLElement): Partial<Record<DetailKey, Drawn>> {
  const frame = mock.getBoundingClientRect();
  const result: Partial<Record<DetailKey, Drawn>> = {};
  for (const el of mock.querySelectorAll<HTMLElement>("[data-detail]")) {
    const rect = el.getBoundingClientRect();
    result[el.dataset.detail as DetailKey] = {
      key: el.dataset.detail as DetailKey,
      kind: el.dataset.kind as DetailKind,
      color: el.dataset.color!,
      background: el.dataset.background!,
      x: (rect.left + rect.width / 2 - frame.left) / frame.width,
      y: (rect.top + rect.height / 2 - frame.top) / frame.height,
    };
  }
  return result;
}
