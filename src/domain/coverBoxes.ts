/**
 * Boxes that cover private details on a receipt photo (D-81), as fractions of the picture (0 to 1), so the same boxes
 * fit the preview on screen and the full-size file.
 */
export interface CoverBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Size {
  width: number;
  height: number;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** The box between two points on a preview of `size`; null when it's a tap or too thin to cover anything. */
export function boxBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
  size: Size,
  min = 8,
): CoverBox | null {
  if (size.width <= 0 || size.height <= 0) return null;
  if (Math.abs(a.x - b.x) < min || Math.abs(a.y - b.y) < min) return null;
  const x = clamp(Math.min(a.x, b.x) / size.width);
  const y = clamp(Math.min(a.y, b.y) / size.height);
  const w = clamp(Math.max(a.x, b.x) / size.width) - x;
  const h = clamp(Math.max(a.y, b.y) / size.height) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

/** The box in pixels, grown outward to whole pixels so no sliver of what's under it shows at an edge. */
export function boxPixels(box: CoverBox, size: Size) {
  const left = Math.max(0, Math.floor(box.x * size.width));
  const top = Math.max(0, Math.floor(box.y * size.height));
  return {
    left,
    top,
    width: Math.min(size.width, Math.ceil((box.x + box.w) * size.width)) - left,
    height: Math.min(size.height, Math.ceil((box.y + box.h) * size.height)) - top,
  };
}

/** The largest whole-pixel size with the photo's shape that fits inside `max`. */
export function fitInside(photo: Size, max: Size): Size {
  if (photo.width <= 0 || photo.height <= 0) return { width: 0, height: 0 };
  const k = Math.min(max.width / photo.width, max.height / photo.height);
  return { width: Math.max(0, Math.floor(photo.width * k)), height: Math.max(0, Math.floor(photo.height * k)) };
}
