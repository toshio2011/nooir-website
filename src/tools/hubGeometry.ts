import {
  runHubAutoFit,
  runHubContextPeek,
  runHubDetectedPanelTrim,
  runHubIsSparse,
  runHubLandscapeFor,
  runHubLandscapeForMaximumFill,
  runHubOverviewRegions,
  runHubPageSlices,
  runHubReadablePanelRefiner,
  runHubReadableRowRefiner,
  runHubRefitFinalSlices,
  runHubRowDetection,
  runHubSafeSlices,
  runHubSourceRegions,
  runHubPanelDetection,
  type HubFitSlice,
  type HubRegion,
  type HubInnerPanelRecovery,
} from "./hubPanel";

export type HubPanelMode = "OFF" | "ROW_BY_ROW" | "PANEL_BY_PANEL";
export type HubOrientation = "PORTRAIT" | "LANDSCAPE" | "AUTO_FIT";
export type HubLayout = "AUTO" | "PAGED" | "WEBTOON";

/** Browser adapter options mapped to MangaConversionOptions in the pinned Hub source. */
export type HubMangaOptions = {
  layout: HubLayout;
  cropWhiteMargins: boolean;
  splitSpreads: boolean;
  rightToLeft: boolean;
  orientation: HubOrientation;
  overlapPercent: number;
  panelMode: HubPanelMode;
  showFullPageBeforeSplits: boolean;
  contextPeekPercent: number;
  enlargeOversizedSplits: boolean;
  minimumScreenFillPercent: number;
  keepChapterFirstPageWhole: boolean;
};

export type HubOutputFrame = {
  region: HubRegion;
  landscape: boolean;
  overview: boolean;
  trimMode: "none" | "detected-panel" | "legacy-page";
};

type DetectedPanel = {
  region: HubRegion;
  preserveWhole: boolean;
  allowSingleEdgeZoom: boolean;
};

const whole = (width: number, height: number): HubRegion => ({ left: 0, top: 0, right: width, bottom: height });
const inkAt = (gray: Uint8Array, width: number, threshold: number) => (x: number, y: number) => gray[y * width + x]! < threshold;

function detectPanels(
  thumbnailGray: Uint8Array, thumbnailWidth: number, thumbnailHeight: number,
  sourceWidth: number, sourceHeight: number, options: HubMangaOptions,
): DetectedPanel[] | null {
  if (options.panelMode !== "PANEL_BY_PANEL" && options.panelMode !== "ROW_BY_ROW") return null;
  if (sourceHeight > sourceWidth * 3) return null;
  const plan = options.panelMode === "ROW_BY_ROW"
    ? runHubRowDetection(thumbnailGray, thumbnailWidth, thumbnailHeight)
    : runHubPanelDetection(thumbnailGray, thumbnailWidth, thumbnailHeight, options.rightToLeft, options.enlargeOversizedSplits);
  if (plan.usedFullPageFallback) return null;
  const regions = runHubSourceRegions(
    plan, thumbnailWidth, thumbnailHeight, sourceWidth, sourceHeight, options.overlapPercent,
  );
  return regions.map((region, index) => {
    const sparse = options.panelMode !== "OFF" && options.layout !== "WEBTOON" &&
      runHubIsSparse(thumbnailGray, thumbnailWidth, thumbnailHeight, plan.regions[index]!, 220);
    return {
      region,
      preserveWhole: sparse || (options.panelMode === "PANEL_BY_PANEL" && plan.preserveSingleFrame && plan.regions.length === 1),
      allowSingleEdgeZoom: options.panelMode === "PANEL_BY_PANEL" && plan.allowSingleEdgeZoom && plan.regions.length === 1,
    };
  });
}

/**
 * Apply AndroidPageSource's panel/page planning around the exact Kotlin/JS Hub
 * geometry engine. Pixel decoding and Canvas rendering stay in the worker
 * adapter; no geometry thresholds are reimplemented here.
 */
export function planHubOutputFrames(
  sourceGray: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  thumbnailGray: Uint8Array,
  thumbnailWidth: number,
  thumbnailHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  options: HubMangaOptions,
  recoverInnerPanels?: HubInnerPanelRecovery,
): HubOutputFrame[] {
  const needsGray = options.panelMode !== "OFF" || options.cropWhiteMargins;
  if (needsGray && sourceGray.length !== sourceWidth * sourceHeight) throw new RangeError("Hub source grayscale dimensions do not match.");
  if (options.panelMode !== "OFF" && thumbnailGray.length !== thumbnailWidth * thumbnailHeight) throw new RangeError("Hub thumbnail grayscale dimensions do not match.");

  const auto = options.panelMode !== "OFF" && options.orientation === "AUTO_FIT";
  const manualRotate = options.orientation === "LANDSCAPE" && viewportWidth < viewportHeight;
  const manualViewWidth = manualRotate ? viewportHeight : viewportWidth;
  const manualViewHeight = manualRotate ? viewportWidth : viewportHeight;
  const sourceWhole = whole(sourceWidth, sourceHeight);
  const sparseWhole = options.panelMode === "PANEL_BY_PANEL" && options.layout !== "WEBTOON" &&
    sourceHeight <= sourceWidth * 3 && runHubIsSparse(sourceGray, sourceWidth, sourceHeight, sourceWhole, 247)
    ? sourceWhole : null;
  const detected = sparseWhole ? [{ region: sparseWhole, preserveWhole: true, allowSingleEdgeZoom: false }]
    : detectPanels(thumbnailGray, thumbnailWidth, thumbnailHeight, sourceWidth, sourceHeight, options);
  const panels = detected && options.cropWhiteMargins
    ? detected.map((panel) => panel.preserveWhole ? panel : {
      ...panel,
      region: runHubDetectedPanelTrim(sourceGray, sourceWidth, sourceHeight, panel.region),
    })
    : detected;

  let planned: HubFitSlice[];
  if (sparseWhole) {
    planned = [{
      ...sparseWhole,
      landscape: auto
        ? runHubLandscapeForMaximumFill(sparseWhole, Math.min(viewportWidth, viewportHeight), Math.max(viewportWidth, viewportHeight))
        : manualRotate,
    }];
  } else if (panels && options.panelMode === "ROW_BY_ROW" && auto) {
    planned = runHubAutoFit(panels.map((panel) => panel.region), Math.min(viewportWidth, viewportHeight),
      Math.max(viewportWidth, viewportHeight), options.rightToLeft, options.overlapPercent, true);
  } else if (panels && options.panelMode === "ROW_BY_ROW") {
    planned = panels.map((panel) => ({ ...panel.region, landscape: manualRotate }));
  } else if (options.panelMode === "ROW_BY_ROW" && panels === null) {
    planned = [{
      ...sourceWhole,
      landscape: auto
        ? runHubLandscapeFor(sourceWhole, Math.min(viewportWidth, viewportHeight), Math.max(viewportWidth, viewportHeight))
        : manualRotate,
    }];
  } else if (panels && options.panelMode === "PANEL_BY_PANEL" && auto) {
    const fits = runHubAutoFit(panels.map((panel) => panel.region), Math.min(viewportWidth, viewportHeight),
      Math.max(viewportWidth, viewportHeight), options.rightToLeft, options.overlapPercent, true);
    planned = fits.flatMap((fit, index) => {
      const viewWidth = fit.landscape ? Math.max(viewportWidth, viewportHeight) : Math.min(viewportWidth, viewportHeight);
      const viewHeight = fit.landscape ? Math.min(viewportWidth, viewportHeight) : Math.max(viewportWidth, viewportHeight);
      const panel = panels[index]!;
      const parts = panel.preserveWhole ? [fit] : runHubSafeSlices(sourceGray, sourceWidth, sourceHeight, fit,
        viewWidth, viewHeight, options.rightToLeft, options.overlapPercent).map((region) => ({ ...region, landscape: false }));
      return panel.preserveWhole
        ? parts
        : runHubRefitFinalSlices(parts, Math.min(viewportWidth, viewportHeight), Math.max(viewportWidth, viewportHeight));
    });
  } else if (panels && options.panelMode === "PANEL_BY_PANEL") {
    planned = panels.flatMap((panel) => {
      const parts = panel.preserveWhole ? [panel.region] : runHubSafeSlices(sourceGray, sourceWidth, sourceHeight,
        panel.region, manualViewWidth, manualViewHeight, options.rightToLeft, options.overlapPercent);
      return parts.map((region) => ({ ...region, landscape: manualRotate }));
    });
  } else {
    const regions = runHubPageSlices({
      sourceWidth, sourceHeight, viewportWidth: manualViewWidth, viewportHeight: manualViewHeight,
      layout: options.layout, splitSpreads: options.splitSpreads, rightToLeft: options.rightToLeft,
      overlapPercent: options.overlapPercent,
      orientation: auto || options.orientation === "AUTO_FIT" ? "PORTRAIT" : options.orientation,
    });
    planned = regions.map((region) => ({ ...region, landscape: manualRotate }));
  }

  let slices = planned;
  if (options.panelMode === "PANEL_BY_PANEL" && panels && !sparseWhole && options.layout !== "WEBTOON" && planned.length <= 32) {
    slices = runHubReadablePanelRefiner(sourceGray, planned,
      panels.filter((panel) => panel.preserveWhole).map((panel) => panel.region), {
        sourceWidth, sourceHeight,
        portraitWidth: Math.min(viewportWidth, viewportHeight), portraitHeight: Math.max(viewportWidth, viewportHeight),
        autoFit: auto,
        allowSingleEdgeZoom: panels.length === 1 && panels[0]!.allowSingleEdgeZoom,
        enlargeOversizedSplits: options.enlargeOversizedSplits,
        minimumScreenFillPercent: options.minimumScreenFillPercent,
        requireZoomGain: true,
      }, recoverInnerPanels);
  } else if (options.panelMode === "ROW_BY_ROW" && panels && options.enlargeOversizedSplits && options.layout !== "WEBTOON") {
    slices = runHubReadableRowRefiner(sourceGray, planned,
      panels.filter((panel) => panel.preserveWhole).map((panel) => panel.region), {
        sourceWidth, sourceHeight,
        portraitWidth: Math.min(viewportWidth, viewportHeight), portraitHeight: Math.max(viewportWidth, viewportHeight),
        autoFit: auto,
        minimumScreenFillPercent: options.minimumScreenFillPercent,
      });
  }

  const framed = options.contextPeekPercent > 0 && options.panelMode === "PANEL_BY_PANEL" && panels &&
    panels.length >= 2 && slices.length === panels.length && panels.every((panel) => !panel.preserveWhole) &&
    options.layout !== "WEBTOON"
    ? runHubContextPeek(slices, sourceWidth, sourceHeight, options.contextPeekPercent)
        .map((region, index) => ({ ...slices[index]!, ...region }))
    : slices;
  const trimFallback: HubOutputFrame["trimMode"] = options.cropWhiteMargins && panels === null
    ? options.panelMode === "PANEL_BY_PANEL" && options.layout !== "WEBTOON" ? "detected-panel" : "legacy-page"
    : "none";
  const output: HubOutputFrame[] = options.showFullPageBeforeSplits && framed.length > 1
    ? [{ region: sourceWhole, landscape: false, overview: true, trimMode: "none" }, ...framed.map((slice) => ({
      region: { left: slice.left, top: slice.top, right: slice.right, bottom: slice.bottom },
      landscape: slice.landscape, overview: false, trimMode: trimFallback,
    }))]
    : framed.map((slice) => ({
      region: { left: slice.left, top: slice.top, right: slice.right, bottom: slice.bottom },
      landscape: slice.landscape, overview: false, trimMode: trimFallback,
    }));
  // Keep this explicit call in the worker adapter path so its page order is
  // the same helper used by Hub's page source and the golden harness.
  const orderedRegions = runHubOverviewRegions(framed, sourceWidth, sourceHeight,
    options.showFullPageBeforeSplits && framed.length > 1);
  if (orderedRegions.length !== output.length || output.some((frame, index) => {
    const region = orderedRegions[index]!;
    return frame.region.left !== region.left || frame.region.top !== region.top ||
      frame.region.right !== region.right || frame.region.bottom !== region.bottom;
  })) throw new Error("Hub page order changed while applying overview framing.");
  return output;
}

/** AndroidPageSource.trimWhite sampling and 30% guard, for legacy page layouts. */
export function trimHubLegacyPageMargins(gray: Uint8Array, width: number, region: HubRegion): HubRegion {
  const regionWidth = region.right - region.left, regionHeight = region.bottom - region.top;
  const step = Math.max(2, Math.min(regionWidth, regionHeight) / 300 | 0);
  let left = region.right, top = region.bottom, right = region.left, bottom = region.top, samples = 0;
  for (let y = region.top; y < region.bottom; y += step) for (let x = region.left; x < region.right; x += step) {
    if (gray[y * width + x]! < 240) {
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y); samples++;
    }
  }
  if (samples < 12) return region;
  const maxX = Math.trunc(regionWidth * 30 / 100), maxY = Math.trunc(regionHeight * 30 / 100);
  return {
    left: Math.max(region.left, Math.min(left, region.left + maxX)),
    top: Math.max(region.top, Math.min(top, region.top + maxY)),
    right: Math.min(region.right, Math.max(right + step, region.right - maxX)),
    bottom: Math.min(region.bottom, Math.max(bottom + step, region.bottom - maxY)),
  };
}
