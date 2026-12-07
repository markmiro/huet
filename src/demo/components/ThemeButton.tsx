import { useLayoutEffect, useRef } from "react";
import { mountTheme } from "huet";
import { recolorMedia, type MediaHandle } from "huet/media";
import { mountFonts } from "huet-emoji";
import { EmbeddedThemeConfigurator } from "huet-react";
import { setDemoTheme, themeApplied, themeName, useDemoTheme } from "./themeStore";
import twemojiPalette from "../assets/fonts/twemoji-demo.palette.json";

/**
 * Themes `#page` and recolors its marked images, SVGs, videos and iframes,
 * and text set in Twemoji, with the demo's theme. A theme that changes no
 * media, like Base or image strength 0, shows the originals.
 */
function usePageTheme() {
  const { theme, background, themes } = useDemoTheme();
  const colors = useRef<ReturnType<typeof mountTheme>>(undefined);
  const media = useRef<MediaHandle>(undefined);
  const fonts = useRef<ReturnType<typeof mountFonts>>(undefined);
  useLayoutEffect(() => {
    const page = document.getElementById("page")!;
    if (colors.current) colors.current.update(theme, { background });
    else colors.current = mountTheme(page, theme, { background });
    media.current = recolorMedia(page, theme);
    // Only the Images page has text in the emoji font. A new palette lays out
    // the text that could use it again, so other pages go without one. The
    // palette was read ahead of time, so emoji never show unthemed.
    if (fonts.current) fonts.current.update(theme);
    else if (page.querySelector(".emoji-text"))
      fonts.current = mountFonts(page, theme, { fonts: [{ family: "Twemoji", colors: twemojiPalette }] });
    const name = themeName(theme);
    // Left alone while a theme is dragged, so the page's observers have nothing to look at
    for (const el of document.querySelectorAll("[data-theme-name]")) if (el.textContent !== name) el.textContent = name;
    themeApplied({ theme, background });
    // The theme's name can change with the list, as when it's saved or renamed
  }, [theme, background, themes]);
  useLayoutEffect(
    () => () => {
      colors.current?.destroy();
      media.current?.destroy();
      fonts.current?.destroy();
    },
    [],
  );
}

/**
 * The embedded theme configurator, at the right end of the header. It themes
 * the page with whatever the configurator picks, including the page's
 * background from its Edit Theme tab.
 */
export default function ThemeButton() {
  const { theme, background, themes } = useDemoTheme();
  usePageTheme();
  return (
    <div className="ml-auto px-2 py-1 text-sm">
      <EmbeddedThemeConfigurator
        mode="outlined"
        value={theme}
        onChange={(next) => setDemoTheme({ theme: next })}
        themes={themes}
        onThemesChange={(next) => setDemoTheme({ themes: next })}
        background={background}
        onBackgroundChange={(next) => setDemoTheme({ background: next })}
      />
    </div>
  );
}
