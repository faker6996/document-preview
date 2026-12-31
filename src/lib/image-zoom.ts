export type Size = { width: number; height: number };

export const MIN_IMAGE_ZOOM = 0.05;
export const MAX_IMAGE_ZOOM = 8;
const ZOOM_STEPS = [0.05, 0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8];

export function clampImageZoom(zoom: number): number {
  return Math.min(MAX_IMAGE_ZOOM, Math.max(MIN_IMAGE_ZOOM, zoom));
}

export function stepImageZoom(current: number, direction: 1 | -1): number {
  const epsilon = 0.005;
  if (direction > 0) return ZOOM_STEPS.find((step) => step > current + epsilon) ?? MAX_IMAGE_ZOOM;
  return [...ZOOM_STEPS].reverse().find((step) => step < current - epsilon) ?? MIN_IMAGE_ZOOM;
}

/** Bounding box after a rotation by a multiple of 90 degrees. */
export function rotatedSize({ width, height }: Size, rotation: number): Size {
  return rotation % 180 === 0 ? { width, height } : { width: height, height: width };
}

/** Scale that shows the whole image; small images are not enlarged. */
export function fitImageScale(image: Size, stage: Size): number {
  if (image.width <= 0 || image.height <= 0 || stage.width <= 0 || stage.height <= 0) return 1;
  return clampImageZoom(Math.min(1, stage.width / image.width, stage.height / image.height));
}
