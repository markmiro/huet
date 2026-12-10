/**
 * Which elements each kind of media mount recolors unless given a `selector`:
 * marked elements, and every one inside a marked element. Kept apart so
 * `huet/media` can look for them without loading the mounts.
 */
export declare const defaultSelectors: {
    readonly images: "img[data-huet-recolor], [data-huet-recolor] img";
    readonly svgs: "svg[data-huet-recolor], [data-huet-recolor] svg";
    readonly videos: "video[data-huet-recolor], [data-huet-recolor] video";
    readonly iframes: "iframe[data-huet-recolor], [data-huet-recolor] iframe";
};
