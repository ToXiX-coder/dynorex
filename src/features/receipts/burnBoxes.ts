import type { RefObject } from "react";
import { PixelRatio, type View } from "react-native";
import type { CoverBox, Size } from "@/domain/coverBoxes";
import type { PreparedPhoto } from "@/services/media/photos";

/**
 * Phones: photographs the preview with its boxes drawn on, so the new file never held what's under them. Its size is
 * the preview's real pixels. Throws on failure; the caller must never fall back to the uncovered photo.
 */
export async function burnBoxes(
  photo: PreparedPhoto,
  _boxes: readonly CoverBox[],
  preview: RefObject<View | null>,
  shown: Size,
): Promise<PreparedPhoto> {
  const { captureRef } = await import("react-native-view-shot");
  const uri = await captureRef(preview, { format: "jpg", quality: 0.9, result: "tmpfile" });
  return {
    uri,
    width: PixelRatio.getPixelSizeForLayoutSize(shown.width),
    height: PixelRatio.getPixelSizeForLayoutSize(shown.height),
    source: photo.source,
  };
}
