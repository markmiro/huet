/**
 * Which elements each kind of media mount recolors unless given a `selector`:
 * marked elements, and every one inside a marked element. Kept apart so
 * `huet/media` can look for them without loading the mounts.
 */
export const defaultSelectors = {
  images: "img[data-huet-recolor], [data-huet-recolor] img",
  svgs: "svg[data-huet-recolor], [data-huet-recolor] svg",
  videos: "video[data-huet-recolor], [data-huet-recolor] video",
  iframes: "iframe[data-huet-recolor], [data-huet-recolor] iframe",
} as const;
