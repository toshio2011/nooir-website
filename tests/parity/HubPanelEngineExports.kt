package nooir.parity

import dev.nooir.bridge.PageRegion
import dev.nooir.bridge.PanelAutoFit
import dev.nooir.bridge.PanelContextPeek
import dev.nooir.bridge.PanelDetectionCore
import dev.nooir.bridge.PanelFitSlice
import dev.nooir.bridge.PanelPlan
import dev.nooir.bridge.PanelSafeSlicePlanner
import dev.nooir.bridge.PanelViewportPlanner
import dev.nooir.bridge.PanelWhitespaceCrop
import dev.nooir.bridge.PageSlicePlanner
import dev.nooir.bridge.NaturalPageOrder
import kotlin.js.ExperimentalJsExport
import kotlin.js.JsExport

private fun jsonString(value: String): String = "\"" + value
    .replace("\\", "\\\\")
    .replace("\"", "\\\"")
    .replace("\n", "\\n")
    .replace("\r", "\\r") + "\""

private fun regionsJson(regions: List<PageRegion>): String = regions.joinToString(
    prefix = "[", postfix = "]", separator = ",",
) { "[${it.left},${it.top},${it.right},${it.bottom}]" }

private fun fitsJson(slices: List<PanelFitSlice>): String = slices.joinToString(
    prefix = "[", postfix = "]", separator = ",",
) { "[${it.region.left},${it.region.top},${it.region.right},${it.region.bottom},${if (it.landscape) 1 else 0}]" }

private fun panelRecoveryResultJson(
    candidateRows: List<PageRegion>, slices: List<PanelFitSlice>,
): String = "{\"candidateRows\":${regionsJson(candidateRows)},\"slices\":${fitsJson(slices)}}"

private fun planJson(plan: PanelPlan): String =
    "{\"regions\":${regionsJson(plan.regions)}," +
        "\"usedFullPageFallback\":${plan.usedFullPageFallback}," +
        "\"reason\":${jsonString(plan.reason)}," +
        "\"preserveSingleFrame\":${plan.preserveSingleFrame}," +
        "\"allowSingleEdgeZoom\":${plan.allowSingleEdgeZoom}}"

private fun rects(values: IntArray, count: Int): List<PageRegion> {
    require(count >= 0 && values.size == count * 4)
    return List(count) { i ->
        val offset = i * 4
        PageRegion(values[offset], values[offset + 1], values[offset + 2], values[offset + 3])
    }
}

private fun fitSlices(values: IntArray, count: Int): List<PanelFitSlice> {
    require(count >= 0 && values.size == count * 5)
    return List(count) { i ->
        val offset = i * 5
        PanelFitSlice(
            PageRegion(values[offset], values[offset + 1], values[offset + 2], values[offset + 3]),
            values[offset + 4] != 0,
        )
    }
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubDetectPanels(
    width: Int, height: Int, grayscale: ByteArray,
    rightToLeft: Boolean, enlargeOversizedSplits: Boolean,
): String = planJson(PanelDetectionCore.detect(
    width, height, grayscale, rightToLeft, enlargeOversizedSplits,
))

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubDetectRows(width: Int, height: Int, grayscale: ByteArray): String =
    planJson(PanelDetectionCore.detectRows(width, height, grayscale))

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubPageSlices(
    sourceWidth: Int, sourceHeight: Int, viewportWidth: Int, viewportHeight: Int,
    layout: String, splitSpreads: Boolean, rightToLeft: Boolean,
    overlapPercent: Int, orientation: String,
): String = regionsJson(PageSlicePlanner.plan(
    sourceWidth, sourceHeight, viewportWidth, viewportHeight,
    layout, splitSpreads, rightToLeft, overlapPercent, orientation,
))

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubSourceRegions(
    thumbnailRegions: IntArray, count: Int,
    thumbnailWidth: Int, thumbnailHeight: Int,
    sourceWidth: Int, sourceHeight: Int, overlapPercent: Int,
    usedFullPageFallback: Boolean,
): String {
    val plan = PanelPlan(
        rects(thumbnailRegions, count), usedFullPageFallback, "",
    )
    val padding = PanelDetectionCore.overlapPaddingPercent(overlapPercent)
    return regionsJson(PanelDetectionCore.sourceRegions(
        plan, thumbnailWidth, thumbnailHeight, sourceWidth, sourceHeight, padding,
    ))
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubSafeSlices(
    sourceWidth: Int, sourceHeight: Int,
    left: Int, top: Int, right: Int, bottom: Int,
    viewportWidth: Int, viewportHeight: Int,
    rightToLeft: Boolean, overlapPercent: Int, grayscale: ByteArray,
): String {
    require(grayscale.size == sourceWidth * sourceHeight)
    val panel = PageRegion(left, top, right, bottom)
    val slices = PanelSafeSlicePlanner.plan(
        panel, viewportWidth, viewportHeight, rightToLeft, overlapPercent,
    ) { x, y -> (grayscale[y * sourceWidth + x].toInt() and 255) < 247 }
    return regionsJson(slices)
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubViewportSlices(
    left: Int, top: Int, right: Int, bottom: Int,
    viewportWidth: Int, viewportHeight: Int,
    rightToLeft: Boolean, overlapPercent: Int, preserveWholePanel: Boolean,
): String = regionsJson(PanelViewportPlanner.plan(
    PageRegion(left, top, right, bottom), viewportWidth, viewportHeight,
    rightToLeft, overlapPercent, preserveWholePanel,
))

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubAutoFit(
    flattenedPanels: IntArray, count: Int,
    portraitWidth: Int, portraitHeight: Int,
    rightToLeft: Boolean, overlapPercent: Int, preserveWholePanels: Boolean,
): String = fitsJson(PanelAutoFit.plan(
    rects(flattenedPanels, count), portraitWidth, portraitHeight,
    rightToLeft, overlapPercent, preserveWholePanels,
))

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubRefitFinalSlices(
    flattenedRegions: IntArray, count: Int,
    portraitWidth: Int, portraitHeight: Int,
): String = fitsJson(PanelAutoFit.refitFinalSlices(
    rects(flattenedRegions, count), portraitWidth, portraitHeight,
))

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubContextPeek(
    flattenedRegions: IntArray, count: Int,
    sourceWidth: Int, sourceHeight: Int, percent: Int,
): String = regionsJson(PanelContextPeek.expand(
    rects(flattenedRegions, count), sourceWidth, sourceHeight, percent,
))

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubOverviewRegions(
    flattenedRegions: IntArray, count: Int,
    sourceWidth: Int, sourceHeight: Int, showOverview: Boolean,
): String {
    val regions = rects(flattenedRegions, count)
    return regionsJson(if (showOverview && regions.size > 1)
        listOf(PageRegion(0, 0, sourceWidth, sourceHeight)) + regions else regions)
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubRefinePanelSlices(
    flattenedFits: IntArray, count: Int,
    flattenedProtectedRegions: IntArray, protectedCount: Int,
    sourceWidth: Int, sourceHeight: Int,
    portraitWidth: Int, portraitHeight: Int, grayscale: ByteArray,
    autoFit: Boolean, allowSingleEdgeZoom: Boolean,
    enlargeOversizedSplits: Boolean, minimumScreenFillPercent: Int,
    requireZoomGain: Boolean,
    flattenedRecovery: IntArray, recoveryCount: Int, captureCandidates: Boolean,
): String {
    require(grayscale.size == sourceWidth * sourceHeight)
    require(recoveryCount >= 0)
    val recoveredByRegion = mutableMapOf<String, List<PageRegion>?>()
    var cursor = 0
    repeat(recoveryCount) {
        require(cursor + 5 <= flattenedRecovery.size)
        val left = flattenedRecovery[cursor]
        val top = flattenedRecovery[cursor + 1]
        val right = flattenedRecovery[cursor + 2]
        val bottom = flattenedRecovery[cursor + 3]
        val recoveredCount = flattenedRecovery[cursor + 4]
        cursor += 5
        require(recoveredCount == 0 || recoveredCount in 2..6)
        require(cursor + recoveredCount * 4 <= flattenedRecovery.size)
        val recovered = if (recoveredCount == 0) null else rects(
            flattenedRecovery.copyOfRange(cursor, cursor + recoveredCount * 4), recoveredCount,
        )
        cursor += recoveredCount * 4
        recoveredByRegion["$left,$top,$right,$bottom"] = recovered
    }
    require(cursor == flattenedRecovery.size)
    val inkAt: (Int, Int) -> Boolean = { x, y ->
        (grayscale[y * sourceWidth + x].toInt() and 255) < 247
    }
    val candidateRows = mutableListOf<PageRegion>()
    val refined = dev.nooir.bridge.PanelReadableSliceRefiner.refine(
        input = fitSlices(flattenedFits, count),
        sourceWidth = sourceWidth,
        sourceHeight = sourceHeight,
        portraitWidth = portraitWidth,
        portraitHeight = portraitHeight,
        inkAt = inkAt,
        protectedRegions = rects(flattenedProtectedRegions, protectedCount),
        autoFit = autoFit,
        recoverInnerPanels = { row ->
            if (captureCandidates) {
                candidateRows.add(row)
                null
            } else recoveredByRegion["${row.left},${row.top},${row.right},${row.bottom}"]
        },
        allowSingleEdgeZoom = allowSingleEdgeZoom,
        enlargeOversizedSplits = enlargeOversizedSplits,
        minimumScreenFillPercent = minimumScreenFillPercent,
        requireZoomGain = requireZoomGain,
    )
    return panelRecoveryResultJson(candidateRows, refined)
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubRefineRowSlices(
    flattenedFits: IntArray, count: Int,
    flattenedProtectedRegions: IntArray, protectedCount: Int,
    sourceWidth: Int, sourceHeight: Int,
    portraitWidth: Int, portraitHeight: Int, grayscale: ByteArray,
    autoFit: Boolean, minimumScreenFillPercent: Int,
): String {
    require(grayscale.size == sourceWidth * sourceHeight)
    val inkAt: (Int, Int) -> Boolean = { x, y ->
        (grayscale[y * sourceWidth + x].toInt() and 255) < 247
    }
    val refined = dev.nooir.bridge.PanelReadableSliceRefiner.refineRows(
        input = fitSlices(flattenedFits, count),
        sourceWidth = sourceWidth,
        sourceHeight = sourceHeight,
        portraitWidth = portraitWidth,
        portraitHeight = portraitHeight,
        inkAt = inkAt,
        autoFit = autoFit,
        minimumScreenFillPercent = minimumScreenFillPercent,
        protectedRegions = rects(flattenedProtectedRegions, protectedCount),
    )
    return fitsJson(refined)
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubTrimWhitespace(
    sourceWidth: Int, sourceHeight: Int,
    left: Int, top: Int, right: Int, bottom: Int, grayscale: ByteArray,
): String {
    require(grayscale.size == sourceWidth * sourceHeight)
    val trimmed = PanelWhitespaceCrop.trim(PageRegion(left, top, right, bottom)) { x, y ->
        (grayscale[y * sourceWidth + x].toInt() and 255) < 247
    }
    return regionsJson(listOf(trimmed))
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubTrimDetectedPanel(
    sourceWidth: Int, sourceHeight: Int,
    left: Int, top: Int, right: Int, bottom: Int, grayscale: ByteArray,
): String {
    require(grayscale.size == sourceWidth * sourceHeight)
    val trimmed = PanelWhitespaceCrop.trim(PageRegion(left, top, right, bottom)) { x, y ->
        (grayscale[y * sourceWidth + x].toInt() and 255) < 249
    }
    return regionsJson(listOf(trimmed))
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubIsSparse(
    sourceWidth: Int, sourceHeight: Int,
    left: Int, top: Int, right: Int, bottom: Int,
    grayscale: ByteArray, inkThreshold: Int,
): Boolean {
    require(grayscale.size == sourceWidth * sourceHeight)
    return PanelSafeSlicePlanner.isSparse(PageRegion(left, top, right, bottom)) { x, y ->
        (grayscale[y * sourceWidth + x].toInt() and 255) < inkThreshold
    }
}

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubLandscapeFor(
    left: Int, top: Int, right: Int, bottom: Int,
    portraitWidth: Int, portraitHeight: Int,
): Boolean = PanelAutoFit.landscapeFor(
    PageRegion(left, top, right, bottom), portraitWidth, portraitHeight,
)

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubLandscapeForMaximumFill(
    left: Int, top: Int, right: Int, bottom: Int,
    portraitWidth: Int, portraitHeight: Int,
): Boolean = PanelAutoFit.landscapeForMaximumFill(
    PageRegion(left, top, right, bottom), portraitWidth, portraitHeight,
)

@OptIn(ExperimentalJsExport::class)
@JsExport
fun hubNaturalPageOrderCompare(first: String, second: String): Int = NaturalPageOrder.compare(first, second)
