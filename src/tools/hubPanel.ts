import {
  hubAutoFit,
  hubContextPeek,
  hubDetectPanels,
  hubDetectRows,
  hubIsSparse,
  hubLandscapeFor,
  hubLandscapeForMaximumFill,
  hubNaturalPageOrderCompare,
  hubOverviewRegions,
  hubPageSlices,
  hubRefinePanelSlices,
  hubRefineRowSlices,
  hubRefitFinalSlices,
  hubSafeSlices,
  hubSourceRegions,
  hubTrimWhitespace,
  hubTrimDetectedPanel,
  hubViewportSlices,
} from "../generated/hubPanelEngine.mjs";

export type HubRegion = { left: number; top: number; right: number; bottom: number };
export type HubPanelPlan = {
  regions: HubRegion[];
  usedFullPageFallback: boolean;
  reason: string;
  preserveSingleFrame: boolean;
  allowSingleEdgeZoom: boolean;
};
export type HubFitSlice = HubRegion & { landscape: boolean };
export type HubPageSliceOptions = {
  sourceWidth: number;
  sourceHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  layout: "AUTO" | "PAGED" | "WEBTOON";
  splitSpreads: boolean;
  rightToLeft: boolean;
  overlapPercent: number;
  orientation: "PORTRAIT" | "LANDSCAPE";
};

type GrayBytes = Uint8Array | Uint8ClampedArray | Int8Array;

function grayView(grayscale: GrayBytes, width: number, height: number): Int8Array {
  if (grayscale.byteLength !== width * height) {
    throw new RangeError("Hub panel input dimensions do not match the grayscale buffer");
  }
  return grayscale instanceof Int8Array
    ? grayscale
    : new Int8Array(grayscale.buffer, grayscale.byteOffset, grayscale.byteLength);
}

function flattenedRegions(regions: readonly HubRegion[]): Int32Array {
  const values = new Int32Array(regions.length * 4);
  regions.forEach((region, index) => {
    const offset = index * 4;
    values[offset] = region.left;
    values[offset + 1] = region.top;
    values[offset + 2] = region.right;
    values[offset + 3] = region.bottom;
  });
  return values;
}

function flattenedFits(slices: readonly HubFitSlice[]): Int32Array {
  const values = new Int32Array(slices.length * 5);
  slices.forEach((slice, index) => {
    const offset = index * 5;
    values[offset] = slice.left;
    values[offset + 1] = slice.top;
    values[offset + 2] = slice.right;
    values[offset + 3] = slice.bottom;
    values[offset + 4] = slice.landscape ? 1 : 0;
  });
  return values;
}

function parseRegions(serialized: string): HubRegion[] {
  return (JSON.parse(serialized) as number[][]).map(([left, top, right, bottom]) => ({
    left: left!, top: top!, right: right!, bottom: bottom!,
  }));
}

function parseFits(serialized: string): HubFitSlice[] {
  return (JSON.parse(serialized) as number[][]).map(([left, top, right, bottom, landscape]) => ({
    left: left!, top: top!, right: right!, bottom: bottom!, landscape: landscape === 1,
  }));
}

function parsePlan(serialized: string): HubPanelPlan {
  const plan = JSON.parse(serialized) as Omit<HubPanelPlan, "regions"> & { regions: number[][] };
  return { ...plan, regions: parseRegions(JSON.stringify(plan.regions)) };
}

/** Direct calls into the Kotlin/JS build of Hub's pinned PanelDetectionCore.kt. */
export function runHubPanelDetection(
  grayscale: GrayBytes, width: number, height: number,
  rightToLeft: boolean, enlargeOversizedSplits = true,
): HubPanelPlan {
  return parsePlan(hubDetectPanels(width, height, grayView(grayscale, width, height), rightToLeft, enlargeOversizedSplits));
}

export function runHubRowDetection(grayscale: GrayBytes, width: number, height: number): HubPanelPlan {
  return parsePlan(hubDetectRows(width, height, grayView(grayscale, width, height)));
}

export function runHubPageSlices(options: HubPageSliceOptions): HubRegion[] {
  const { sourceWidth, sourceHeight, viewportWidth, viewportHeight, layout,
    splitSpreads, rightToLeft, overlapPercent, orientation } = options;
  return parseRegions(hubPageSlices(sourceWidth, sourceHeight, viewportWidth, viewportHeight,
    layout, splitSpreads, rightToLeft, overlapPercent, orientation));
}

export function runHubSourceRegions(
  plan: HubPanelPlan, thumbnailWidth: number, thumbnailHeight: number,
  sourceWidth: number, sourceHeight: number, overlapPercent: number,
): HubRegion[] {
  return parseRegions(hubSourceRegions(flattenedRegions(plan.regions), plan.regions.length,
    thumbnailWidth, thumbnailHeight, sourceWidth, sourceHeight, overlapPercent,
    plan.usedFullPageFallback));
}

export function runHubSafeSlices(
  grayscale: GrayBytes, sourceWidth: number, sourceHeight: number, region: HubRegion,
  viewportWidth: number, viewportHeight: number, rightToLeft: boolean, overlapPercent: number,
): HubRegion[] {
  return parseRegions(hubSafeSlices(sourceWidth, sourceHeight, region.left, region.top,
    region.right, region.bottom, viewportWidth, viewportHeight, rightToLeft, overlapPercent,
    grayView(grayscale, sourceWidth, sourceHeight)));
}

export function runHubViewportSlices(
  region: HubRegion, viewportWidth: number, viewportHeight: number,
  rightToLeft: boolean, overlapPercent: number, preserveWholePanel = false,
): HubRegion[] {
  return parseRegions(hubViewportSlices(region.left, region.top, region.right, region.bottom,
    viewportWidth, viewportHeight, rightToLeft, overlapPercent, preserveWholePanel));
}

export function runHubAutoFit(
  regions: readonly HubRegion[], portraitWidth: number, portraitHeight: number,
  rightToLeft: boolean, overlapPercent: number, preserveWholePanels = false,
): HubFitSlice[] {
  return parseFits(hubAutoFit(flattenedRegions(regions), regions.length,
    portraitWidth, portraitHeight, rightToLeft, overlapPercent, preserveWholePanels));
}

export function runHubRefitFinalSlices(
  regions: readonly HubRegion[], portraitWidth: number, portraitHeight: number,
): HubFitSlice[] {
  return parseFits(hubRefitFinalSlices(flattenedRegions(regions), regions.length,
    portraitWidth, portraitHeight));
}

export function runHubContextPeek(
  regions: readonly HubRegion[], sourceWidth: number, sourceHeight: number, percent: number,
): HubRegion[] {
  return parseRegions(hubContextPeek(flattenedRegions(regions), regions.length,
    sourceWidth, sourceHeight, percent));
}

export function runHubOverviewRegions(
  regions: readonly HubRegion[], sourceWidth: number, sourceHeight: number, showOverview: boolean,
): HubRegion[] {
  return parseRegions(hubOverviewRegions(flattenedRegions(regions), regions.length,
    sourceWidth, sourceHeight, showOverview));
}

export type HubReadableSliceOptions = {
  sourceWidth: number;
  sourceHeight: number;
  portraitWidth: number;
  portraitHeight: number;
  autoFit: boolean;
  allowSingleEdgeZoom: boolean;
  enlargeOversizedSplits: boolean;
  minimumScreenFillPercent: number;
  requireZoomGain: boolean;
};

export type HubInnerPanelRecovery = (row: HubRegion) => readonly HubRegion[] | null;

type HubPanelRefinementResult = { candidateRows: number[][]; slices: number[][] };

function parseRefinementResult(serialized: string): HubPanelRefinementResult {
  return JSON.parse(serialized) as HubPanelRefinementResult;
}

function packRecoveredRows(
  rows: readonly HubRegion[], recoverInnerPanels: HubInnerPanelRecovery,
): Int32Array {
  const values: number[] = [];
  for (const row of rows) {
    const recovered = recoverInnerPanels({ ...row });
    values.push(row.left, row.top, row.right, row.bottom, recovered?.length ?? 0);
    for (const region of recovered ?? []) {
      values.push(region.left, region.top, region.right, region.bottom);
    }
  }
  return Int32Array.from(values);
}

export function runHubReadablePanelRefiner(
  grayscale: GrayBytes, slices: readonly HubFitSlice[], protectedRegions: readonly HubRegion[],
  options: HubReadableSliceOptions, recoverInnerPanels?: HubInnerPanelRecovery,
): HubFitSlice[] {
  const { sourceWidth, sourceHeight, portraitWidth, portraitHeight, autoFit,
    allowSingleEdgeZoom, enlargeOversizedSplits, minimumScreenFillPercent, requireZoomGain } = options;
  const fits = flattenedFits(slices);
  const protectedFlat = flattenedRegions(protectedRegions);
  const gray = grayView(grayscale, sourceWidth, sourceHeight);
  const args = [fits, slices.length, protectedFlat, protectedRegions.length,
    sourceWidth, sourceHeight, portraitWidth, portraitHeight, gray, autoFit,
    allowSingleEdgeZoom, enlargeOversizedSplits, minimumScreenFillPercent,
    requireZoomGain] as const;
  if (!recoverInnerPanels) {
    const result = parseRefinementResult(hubRefinePanelSlices(
      ...args, new Int32Array(), 0, false,
    ));
    return parseFits(JSON.stringify(result.slices));
  }

  // Let Hub's Kotlin refiner identify the precise eligible rows after its own
  // merge/guard steps. The browser supplies only the Android Bitmap thumbnail
  // detector callback results; Kotlin still validates coverage, order, size,
  // and view-count limits before accepting them.
  const candidates = parseRefinementResult(hubRefinePanelSlices(
    ...args, new Int32Array(), 0, true,
  )).candidateRows.map(([left, top, right, bottom]) => ({
    left: left!, top: top!, right: right!, bottom: bottom!,
  }));
  const packedRecovery = packRecoveredRows(candidates, recoverInnerPanels);
  const result = parseRefinementResult(hubRefinePanelSlices(
    ...args, packedRecovery, candidates.length, false,
  ));
  return parseFits(JSON.stringify(result.slices));
}

export function runHubReadableRowRefiner(
  grayscale: GrayBytes, slices: readonly HubFitSlice[], protectedRegions: readonly HubRegion[],
  options: Omit<HubReadableSliceOptions, "allowSingleEdgeZoom" | "enlargeOversizedSplits" | "requireZoomGain">,
): HubFitSlice[] {
  const { sourceWidth, sourceHeight, portraitWidth, portraitHeight, autoFit,
    minimumScreenFillPercent } = options;
  return parseFits(hubRefineRowSlices(flattenedFits(slices), slices.length,
    flattenedRegions(protectedRegions), protectedRegions.length,
    sourceWidth, sourceHeight, portraitWidth, portraitHeight,
    grayView(grayscale, sourceWidth, sourceHeight), autoFit, minimumScreenFillPercent));
}

export function runHubWhitespaceCrop(
  grayscale: GrayBytes, sourceWidth: number, sourceHeight: number, region: HubRegion,
): HubRegion {
  return parseRegions(hubTrimWhitespace(sourceWidth, sourceHeight, region.left,
    region.top, region.right, region.bottom, grayView(grayscale, sourceWidth, sourceHeight)))[0]!;
}

/** AndroidPageSource.trimDetectedPanel threshold, delegated to Hub's shared crop engine. */
export function runHubDetectedPanelTrim(
  grayscale: GrayBytes, sourceWidth: number, sourceHeight: number, region: HubRegion,
): HubRegion {
  return parseRegions(hubTrimDetectedPanel(sourceWidth, sourceHeight, region.left,
    region.top, region.right, region.bottom, grayView(grayscale, sourceWidth, sourceHeight)))[0]!;
}

/** AndroidPageSource and PanelSafeSlicePlanner sparse guards. */
export function runHubIsSparse(
  grayscale: GrayBytes, sourceWidth: number, sourceHeight: number,
  region: HubRegion, inkThreshold: number,
): boolean {
  return hubIsSparse(sourceWidth, sourceHeight, region.left, region.top,
    region.right, region.bottom, grayView(grayscale, sourceWidth, sourceHeight), inkThreshold);
}

export function runHubLandscapeFor(region: HubRegion, portraitWidth: number, portraitHeight: number): boolean {
  return hubLandscapeFor(region.left, region.top, region.right, region.bottom, portraitWidth, portraitHeight);
}

export function runHubLandscapeForMaximumFill(region: HubRegion, portraitWidth: number, portraitHeight: number): boolean {
  return hubLandscapeForMaximumFill(region.left, region.top, region.right, region.bottom, portraitWidth, portraitHeight);
}

export function compareHubNaturalPageNames(first: string, second: string): number {
  return hubNaturalPageOrderCompare(first, second);
}
