import { runHubPanelDetection, runHubSourceRegions, type HubPanelPlan, type HubRegion } from "./hubPanel";

export type HubRecoveryThumbnail = {
  canvas: OffscreenCanvas;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  grayscale: Uint8Array;
};

export type HubInnerPanelRecoveryResult = {
  thumbnail: HubRecoveryThumbnail;
  plan: HubPanelPlan;
  sourceRegions: HubRegion[] | null;
};

/** AndroidPageSource.recoverInnerPanelsWithinRow thumbnail bounds and scale. */
export function hubRecoveryThumbnailSize(width: number, height: number): { width: number; height: number } | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 160 || height < 240) return null;
  const scale = Math.min(1, 600 / width, 900 / height);
  const targetWidth = Math.max(1, Math.trunc(width * scale));
  const targetHeight = Math.max(1, Math.trunc(height * scale));
  if (targetWidth < 160 || targetHeight < 240) return null;
  return { width: targetWidth, height: targetHeight };
}

/**
 * AndroidPageSource's second-look Canvas crop, kept separate so its raster
 * output can be measured against Android Bitmap/Canvas before enabling panels.
 * Pass a scratch canvas to reuse bounded temporary storage across rows.
 */
export function drawHubRecoveryThumbnail(
  bitmap: ImageBitmap,
  row: HubRegion,
  scratch?: OffscreenCanvas,
): HubRecoveryThumbnail | null {
  const rowWidth = row.right - row.left;
  const rowHeight = row.bottom - row.top;
  if (row.left < 0 || row.top < 0 || row.right > bitmap.width || row.bottom > bitmap.height) return null;
  const target = hubRecoveryThumbnailSize(rowWidth, rowHeight);
  if (!target) return null;

  const canvas = scratch ?? new OffscreenCanvas(target.width, target.height);
  if (canvas.width !== target.width || canvas.height !== target.height) {
    canvas.width = target.width;
    canvas.height = target.height;
  }
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Inner-panel recovery thumbnail could not be created.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "low";
  context.drawImage(bitmap, row.left, row.top, rowWidth, rowHeight,
    0, 0, target.width, target.height);
  const rgba = context.getImageData(0, 0, target.width, target.height).data;
  const grayscale = new Uint8Array(rgba.length / 4);
  for (let index = 0; index < grayscale.length; index++) {
    const pixel = index * 4;
    const alpha = rgba[pixel + 3]!;
    const luminance = Math.trunc((rgba[pixel]! * 299 + rgba[pixel + 1]! * 587 + rgba[pixel + 2]! * 114) / 1000);
    grayscale[index] = Math.trunc((luminance * alpha + 255 * (255 - alpha)) / 255);
  }
  return { canvas, width: target.width, height: target.height, rgba, grayscale };
}

/** Apply Android's exact second-look detector gates and source-coordinate mapping. */
export function recoverHubInnerPanels(
  bitmap: ImageBitmap,
  row: HubRegion,
  rightToLeft: boolean,
  scratch?: OffscreenCanvas,
): HubInnerPanelRecoveryResult | null {
  const thumbnail = drawHubRecoveryThumbnail(bitmap, row, scratch);
  if (!thumbnail) return null;
  const plan = runHubPanelDetection(thumbnail.grayscale, thumbnail.width, thumbnail.height, rightToLeft, false);
  if (plan.usedFullPageFallback || plan.preserveSingleFrame || plan.regions.length < 2 || plan.regions.length > 6 ||
      !(plan.reason.startsWith("row-first partition") || plan.reason.includes("slanted") || plan.reason.includes("framed components"))) {
    return { thumbnail, plan, sourceRegions: null };
  }
  const rowWidth = row.right - row.left;
  const rowHeight = row.bottom - row.top;
  const sourceRegions = runHubSourceRegions(plan, thumbnail.width, thumbnail.height, rowWidth, rowHeight, 1)
    .map((crop) => ({ ...crop, left: crop.left + row.left, top: crop.top + row.top,
      right: crop.right + row.left, bottom: crop.bottom + row.top }));
  return { thumbnail, plan, sourceRegions };
}
