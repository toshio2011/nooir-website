import { describe, expect, it } from "vitest";
import golden from "../fixtures/hub-panel-golden-v1.json";
import writerMatrix from "../fixtures/hub-android-writer-parity-matrix-v1.json";
import {
  runHubAutoFit,
  runHubContextPeek,
  runHubOverviewRegions,
  runHubPageSlices,
  runHubPanelDetection,
  runHubReadablePanelRefiner,
  runHubReadableRowRefiner,
  runHubRefitFinalSlices,
  runHubRowDetection,
  runHubSafeSlices,
  runHubSourceRegions,
  runHubViewportSlices,
  runHubWhitespaceCrop,
} from "../../src/tools/hubPanel";
import { readPanelFixtures } from "./panelFixture";

const raster = readPanelFixtures();
const tuple = (r: { left: number; top: number; right: number; bottom: number }) => [r.left, r.top, r.right, r.bottom];
const flatten = (regions: readonly { left: number; top: number; right: number; bottom: number }[]) => regions.flatMap(tuple);

describe("Hub panel geometry compiled from pinned Kotlin source", () => {
  it("matches JVM panel detection coordinates, fallback flags and RTL/LTR order", () => {
    const grid = raster.get("panel-grid")!;
    const rtl = runHubPanelDetection(grid.grayscale, grid.width, grid.height, true);
    const ltr = runHubPanelDetection(grid.grayscale, grid.width, grid.height, false);
    const rows = runHubRowDetection(grid.grayscale, grid.width, grid.height);
    const goldenPlan = (plan: typeof rtl) => ({ ...plan, regions: plan.regions.map(tuple) });
    expect(goldenPlan(rtl)).toEqual(golden.panelGrid.rtl);
    expect(goldenPlan(ltr)).toEqual(golden.panelGrid.ltr);
    expect(goldenPlan(rows)).toEqual(golden.panelGrid.rows);
    expect(rtl.regions.map(region => grid.grayscale[(Math.floor((region.top + region.bottom) / 2) * grid.width) + Math.floor((region.left + region.right) / 2)]))
      .toEqual([48, 35, 83, 70, 118, 105]);
    expect(runHubSourceRegions(rtl, grid.width, grid.height, 480, 800, 8).map(tuple))
      .toEqual(golden.panelGrid.source480x800Overlap8);
  });

  it("matches Android row-mode fallback and recovery coordinates", () => {
    const grid = raster.get("panel-grid")!;
    const plan = runHubRowDetection(grid.grayscale, grid.width, grid.height);
    expect(plan.usedFullPageFallback).toBe(false);
    const sourceFrames = runHubSourceRegions(plan, grid.width, grid.height, grid.width, grid.height, 8).map(tuple);
    const rowCases = (writerMatrix as { cases: Array<{ id: string; source: string; panelMode?: string; showFullPageBeforeSplits?: boolean; sourceFrames?: number[][]; rowDetectionFallback?: boolean | null; outputPages?: unknown[] }> })
      .cases.filter((item) => item.panelMode === "ROW_BY_ROW");
    const gridCases = rowCases.filter((item) => item.source === "hub-panel-grid-v1.png");
    expect(gridCases.map((item) => item.id)).toEqual([
      "row-grid-x3-xtc-ltr", "row-grid-x4-xtch-rtl-autofit", "row-grid-x4-xtch-rtl-autofit-no-enlarge",
    ]);
    for (const item of gridCases) {
      const expected = item.showFullPageBeforeSplits ? [[0, 0, grid.width, grid.height], ...sourceFrames] : sourceFrames;
      expect(item.sourceFrames).toEqual(expected);
    }
    const textured = rowCases.find((item) => item.id === "row-textured-x4-xtch-rtl-autofit");
    expect(textured?.rowDetectionFallback).toBe(true);
    expect(textured?.sourceFrames).toEqual([[0, 0, 613, 1017]]);
    const innerRecovery = rowCases.find((item) => item.id === "row-inner-recovery-x4-xtch");
    expect(innerRecovery?.rowDetectionFallback).toBe(false);
    expect(innerRecovery?.sourceFrames).toEqual([[0, 0, 1200, 1504], [0, 1327, 1200, 2200]]);
    expect(innerRecovery?.outputPages).toHaveLength(2);
    const largeGrid = rowCases.find((item) => item.id === "row-large-grid-x3-xtc-ltr");
    expect(largeGrid?.rowDetectionFallback).toBe(false);
    expect(largeGrid?.sourceFrames).toEqual([
      [0, 0, 1200, 1680], [0, 0, 1200, 619], [0, 485, 1200, 1187], [0, 1053, 1200, 1680],
    ]);
    expect(largeGrid?.outputPages).toHaveLength(4);
  });

  it("matches Hub's exact vertical and horizontal safe slicing boundaries", () => {
    const safe = raster.get("safe-tall")!;
    const panel = { left: 0, top: 0, right: safe.width, bottom: safe.height };
    expect(runHubSafeSlices(safe.grayscale, safe.width, safe.height, panel,
      golden.safeTall.viewport[0]!, golden.safeTall.viewport[1]!, true, 0).map(tuple))
      .toEqual(golden.safeTall.slices);
    expect(runHubViewportSlices({ left: 5, top: 7, right: 305, bottom: 2507 }, 480, 800, true, 8).map(tuple))
      .toEqual(golden.viewportTall);
    const wide = { left: 7, top: 9, right: 3007, bottom: 309 };
    expect(runHubViewportSlices(wide, 480, 800, true, 8).map(tuple)).toEqual(golden.viewportWideRtl);
    expect(runHubViewportSlices(wide, 480, 800, false, 8).map(tuple)).toEqual(golden.viewportWideLtr);
  });

  it("matches Hub Auto Fit, final-slice refit, Context Peek, overview and page order", () => {
    const input = [
      { left: 0, top: 0, right: 250, bottom: 600 },
      { left: 0, top: 0, right: 600, bottom: 300 },
      { left: 0, top: 0, right: 400, bottom: 400 },
    ];
    const fits = runHubAutoFit(input, 480, 800, true, 8);
    expect(fits.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual(golden.autoFit);
    const refit = runHubRefitFinalSlices(input, 480, 800);
    expect(refit.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual(golden.autoFit);
    const peekInput = [{ left: 0, top: 0, right: 100, bottom: 80 }, { left: 0, top: 82, right: 100, bottom: 180 }];
    expect(runHubContextPeek(peekInput, 100, 200, 8).map(tuple)).toEqual(golden.contextPeek);
    expect(runHubOverviewRegions(peekInput, 100, 200, true).map(tuple)).toEqual([[0, 0, 100, 200], ...peekInput.map(tuple)]);
    expect(runHubOverviewRegions(peekInput, 100, 200, false).map(tuple)).toEqual(peekInput.map(tuple));
    expect(runHubPageSlices({ sourceWidth: 1600, sourceHeight: 800, viewportWidth: 480,
      viewportHeight: 800, layout: "AUTO", splitSpreads: true, rightToLeft: true,
      overlapPercent: 8, orientation: "PORTRAIT" }).map(tuple)).toEqual(golden.spreadRtl);
    expect(runHubPageSlices({ sourceWidth: 480, sourceHeight: 4000, viewportWidth: 480,
      viewportHeight: 800, layout: "WEBTOON", splitSpreads: true, rightToLeft: true,
      overlapPercent: 8, orientation: "PORTRAIT" }).map(tuple)).toEqual(golden.webtoon);
  });

  it("matches Hub enlargement guards, row refinement and whitespace safety", () => {
    const edge = raster.get("edge-zoom")!;
    const edgeView = [{ left: 0, top: 0, right: edge.width, bottom: edge.height, landscape: false }];
    const edgeOptions = {
      sourceWidth: edge.width, sourceHeight: edge.height, portraitWidth: 480, portraitHeight: 800,
      autoFit: true, allowSingleEdgeZoom: false, enlargeOversizedSplits: true,
      minimumScreenFillPercent: 55, requireZoomGain: false,
    };
    const unchanged = runHubReadablePanelRefiner(edge.grayscale, edgeView, [], edgeOptions);
    expect(unchanged.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual(golden.edgeZoom.normal);
    const zoomed = runHubReadablePanelRefiner(edge.grayscale, edgeView, [], { ...edgeOptions, allowSingleEdgeZoom: true });
    expect(zoomed.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual(golden.edgeZoom.zoom);
    expect(zoomed.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual([
      [0, 0, 725, 616, 1], [0, 484, 725, 1100, 1],
    ]);

    const rows = raster.get("readable-row")!;
    const input = golden.readableRow.input.map(([left, top, right, bottom, landscape]) => ({
      left: left!, top: top!, right: right!, bottom: bottom!, landscape: landscape === 1,
    }));
    const rowOptions = { sourceWidth: rows.width, sourceHeight: rows.height,
      portraitWidth: 480, portraitHeight: 800, autoFit: false, minimumScreenFillPercent: 50 };
    const refined = runHubReadablePanelRefiner(rows.grayscale, input, [], {
      ...rowOptions, allowSingleEdgeZoom: false, enlargeOversizedSplits: true, requireZoomGain: true,
    });
    expect(refined.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual(golden.readableRow.refined);
    const disabled = runHubReadablePanelRefiner(rows.grayscale, input, [], {
      ...rowOptions, allowSingleEdgeZoom: false, enlargeOversizedSplits: false, requireZoomGain: true,
    });
    expect(disabled.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual(golden.readableRow.disabled);
    const rowOnly = runHubReadableRowRefiner(rows.grayscale, input, [], rowOptions);
    expect(rowOnly.map(slice => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual(golden.readableRow.rowMode);

    const whitespace = raster.get("whitespace")!;
    expect(tuple(runHubWhitespaceCrop(whitespace.grayscale, whitespace.width, whitespace.height,
      { left: 0, top: 0, right: whitespace.width, bottom: whitespace.height })))
      .toEqual(golden.whitespace.trimmed[0]);
  });

  it("routes Android inner-row candidates through Kotlin coverage and ordering guards", () => {
    const sourceWidth = 100, sourceHeight = 100;
    const grayscale = new Uint8Array(sourceWidth * sourceHeight).fill(0);
    const input = [
      { left: 0, top: 0, right: sourceWidth, bottom: 60, landscape: false },
      { left: 0, top: 60, right: sourceWidth, bottom: sourceHeight, landscape: false },
    ];
    const recoveredRows: number[][] = [];
    const refined = runHubReadablePanelRefiner(grayscale, input, [], {
      sourceWidth, sourceHeight, portraitWidth: 480, portraitHeight: 800,
      autoFit: false, allowSingleEdgeZoom: false, enlargeOversizedSplits: true,
      minimumScreenFillPercent: 55, requireZoomGain: true,
    }, (row) => {
      recoveredRows.push(tuple(row));
      return [
        { left: row.left, top: row.top, right: 50, bottom: row.bottom },
        { left: 50, top: row.top, right: row.right, bottom: row.bottom },
      ];
    });
    expect(recoveredRows).toEqual([[0, 0, 100, 60]]);
    expect(refined.map((slice) => [...tuple(slice), slice.landscape ? 1 : 0])).toEqual([
      [0, 0, 50, 60, 0], [50, 0, 100, 60, 0], [0, 60, 100, 100, 0],
    ]);
  });
});
