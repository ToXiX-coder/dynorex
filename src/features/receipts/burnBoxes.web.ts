import type { RefObject } from "react";
import type { View } from "react-native";
import { boxPixels, type CoverBox, type Size } from "@/domain/coverBoxes";
import type { PreparedPhoto } from "@/services/media/photos";

/** Browsers: paints the boxes onto the full-size picture. Throws on failure, like the phone version. */
export async function burnBoxes(
  photo: PreparedPhoto,
  boxes: readonly CoverBox[],
  _preview: RefObject<View | null>,
  _shown: Size,
): Promise<PreparedPhoto> {
  const img = new window.Image();
  img.src = photo.uri;
  await img.decode();
  const size = { width: img.naturalWidth, height: img.naturalHeight };
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas");
  ctx.drawImage(img, 0, 0);
  ctx.fillStyle = "#000000";
  for (const b of boxes) {
    const p = boxPixels(b, size);
    ctx.fillRect(p.left, p.top, p.width, p.height);
  }
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("no_blob");
  return { uri: URL.createObjectURL(blob), ...size, source: photo.source };
}
