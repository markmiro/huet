import { gpuRecolor } from "./raster";

/*
  huet/images: every way to recolor media, one mount per kind. Each kind's
  mount lives in its own module (./image-mount, ./svgs, ./videos, ./iframes),
  so recolorMedia loads only the kinds a page uses.
*/

export {
  applyLut,
  applyTransform,
  buildLut,
  changesNothing,
  coordinatesOf,
  rampColor,
  recolorer,
  toCube,
} from "./recolor";
export type { Coordinates, RecolorOptions, Transform } from "./recolor";
export { GpuRecolor } from "./gpu";
export { recolorImage, type ImageOptions } from "./raster";
export { mountImages, type MountImagesOptions } from "./image-mount";
export { mountSvgs, type MountSvgsOptions } from "./svgs";
export { mountVideos, type MountVideosOptions } from "./videos";
export { blendLayers, mountIframes, type BlendLayers, type MountIframesOptions } from "./iframes";

/** True when the `"gpu"` renderer can use WebGL2 in this browser. */
export const hasGpu = () => gpuRecolor() !== null;
