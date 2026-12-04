import dev.nooir.bridge.PageRegion
import dev.nooir.bridge.PageSlicePlanner
import dev.nooir.bridge.PanelAutoFit
import dev.nooir.bridge.PanelContextPeek
import dev.nooir.bridge.PanelDetectionCore
import dev.nooir.bridge.PanelReadableSliceRefiner
import dev.nooir.bridge.PanelSafeSlicePlanner
import dev.nooir.bridge.PanelViewportPlanner
import dev.nooir.bridge.PanelWhitespaceCrop
import java.io.File

private data class Raster(val width: Int, val height: Int, val gray: ByteArray)

private fun readRasters(path: String): Map<String, Raster> {
    val result = linkedMapOf<String, Raster>()
    var name: String? = null
    var width = 0
    var height = 0
    var gray: ByteArray? = null
    for ((lineNumber, raw) in File(path).readLines().withIndex()) {
        val line = raw.substringBefore('#').trim()
        if (line.isEmpty()) continue
        val p = line.split(Regex("\\s+"))
        when (p[0]) {
            "case" -> {
                check(name == null && p.size == 5) { "Invalid case at line ${lineNumber + 1}" }
                name = p[1]
                width = p[2].toInt()
                height = p[3].toInt()
                val background = p[4].toInt()
                require(width > 0 && height > 0 && background in 0..255)
                gray = ByteArray(width * height) { background.toByte() }
            }
            "fill" -> {
                check(name != null && p.size == 6) { "Invalid fill at line ${lineNumber + 1}" }
                val left = p[1].toInt(); val top = p[2].toInt()
                val right = p[3].toInt(); val bottom = p[4].toInt()
                val value = p[5].toInt()
                require(left >= 0 && top >= 0 && right <= width && bottom <= height &&
                    left < right && top < bottom && value in 0..255)
                val pixels = checkNotNull(gray)
                for (y in top until bottom)
                    for (x in left until right)
                        pixels[y * width + x] = value.toByte()
            }
            "hatch" -> {
                check(name != null && p.size == 8) { "Invalid hatch at line ${lineNumber + 1}" }
                val left = p[1].toInt(); val top = p[2].toInt()
                val right = p[3].toInt(); val bottom = p[4].toInt()
                val period = p[5].toInt(); val threshold = p[6].toInt(); val value = p[7].toInt()
                require(left >= 0 && top >= 0 && right <= width && bottom <= height &&
                    left < right && top < bottom && period > 0 && threshold in 0..period && value in 0..255)
                val pixels = checkNotNull(gray)
                for (y in top until bottom)
                    for (x in left until right)
                        if ((x + y) % period < threshold) pixels[y * width + x] = value.toByte()
            }
            "end" -> {
                check(name != null && p.size == 1)
                check(result.put(checkNotNull(name), Raster(width, height, checkNotNull(gray))) == null)
                name = null; gray = null
            }
            else -> error("Unknown fixture directive at line ${lineNumber + 1}")
        }
    }
    check(name == null && result.keys == setOf(
        "panel-grid", "safe-tall", "edge-zoom", "readable-row", "whitespace",
    ))
    return result
}

private fun planJson(plan: dev.nooir.bridge.PanelPlan): String {
    val regions = plan.regions.joinToString(",", "[", "]") {
        "[${it.left},${it.top},${it.right},${it.bottom}]"
    }
    val reason = plan.reason.replace("\\", "\\\\").replace("\"", "\\\"")
        .replace("\n", "\\n").replace("\r", "\\r")
    return "{\"regions\":$regions,\"usedFullPageFallback\":${plan.usedFullPageFallback}," +
        "\"reason\":\"$reason\",\"preserveSingleFrame\":${plan.preserveSingleFrame}," +
        "\"allowSingleEdgeZoom\":${plan.allowSingleEdgeZoom}}"
}

private fun regionsJson(regions: List<PageRegion>): String = regions.joinToString(",", "[", "]") {
    "[${it.left},${it.top},${it.right},${it.bottom}]"
}

private fun fitsJson(slices: List<dev.nooir.bridge.PanelFitSlice>): String =
    slices.joinToString(",", "[", "]") {
        "[${it.region.left},${it.region.top},${it.region.right},${it.region.bottom},${if (it.landscape) 1 else 0}]"
    }

fun main(args: Array<String>) {
    require(args.size == 2) { "Usage: HubPanelGolden <synthetic-spec> <golden-json>" }
    val rasters = readRasters(args[0])
    val grid = checkNotNull(rasters["panel-grid"])
    val rtl = PanelDetectionCore.detect(grid.width, grid.height, grid.gray, true)
    val ltr = PanelDetectionCore.detect(grid.width, grid.height, grid.gray, false)
    val rows = PanelDetectionCore.detectRows(grid.width, grid.height, grid.gray)
    val sourceRegions = PanelDetectionCore.sourceRegions(
        rtl, grid.width, grid.height, 480, 800,
        PanelDetectionCore.overlapPaddingPercent(8),
    )

    val safe = checkNotNull(rasters["safe-tall"])
    val wholeTallPanel = PageRegion(0, 0, safe.width, safe.height)
    val safeSlices = PanelSafeSlicePlanner.plan(
        wholeTallPanel, 480, 800, rightToLeft = true, overlapPercent = 0,
    ) { x, y -> (safe.gray[y * safe.width + x].toInt() and 255) < 247 }
    val viewportTall = PanelViewportPlanner.plan(
        PageRegion(5, 7, 305, 2507), 480, 800, true, 8,
    )
    val viewportWideRtl = PanelViewportPlanner.plan(
        PageRegion(7, 9, 3007, 309), 480, 800, true, 8,
    )
    val viewportWideLtr = PanelViewportPlanner.plan(
        PageRegion(7, 9, 3007, 309), 480, 800, false, 8,
    )
    val autoFit = PanelAutoFit.plan(
        listOf(PageRegion(0, 0, 250, 600), PageRegion(0, 0, 600, 300),
            PageRegion(0, 0, 400, 400)), 480, 800, true, 8,
    )
    val contextPeek = PanelContextPeek.expand(
        listOf(PageRegion(0, 0, 100, 80), PageRegion(0, 82, 100, 180)),
        100, 200, 8,
    )
    val spread = PageSlicePlanner.plan(1600, 800, 480, 800,
        "AUTO", true, true, 8, "PORTRAIT")
    val webtoon = PageSlicePlanner.plan(480, 4000, 480, 800,
        "WEBTOON", true, true, 8, "PORTRAIT")
    val edge = checkNotNull(rasters["edge-zoom"])
    val edgeFit = listOf(dev.nooir.bridge.PanelFitSlice(
        PageRegion(0, 0, edge.width, edge.height), false,
    ))
    val edgeInk: (Int, Int) -> Boolean = { x, y ->
        (edge.gray[y * edge.width + x].toInt() and 255) < 247
    }
    val edgeNormal = PanelReadableSliceRefiner.refine(
        edgeFit, edge.width, edge.height, 480, 800, edgeInk,
    )
    val edgeZoom = PanelReadableSliceRefiner.refine(
        edgeFit, edge.width, edge.height, 480, 800, edgeInk, allowSingleEdgeZoom = true,
    )
    val readableRow = checkNotNull(rasters["readable-row"])
    val readableRowInputs = listOf(
        dev.nooir.bridge.PanelFitSlice(PageRegion(0, 0, 600, 1050), true),
        dev.nooir.bridge.PanelFitSlice(PageRegion(0, 1050, 600, 1400), true),
    )
    val rowInk: (Int, Int) -> Boolean = { x, y ->
        (readableRow.gray[y * readableRow.width + x].toInt() and 255) < 247
    }
    val rowRefine = PanelReadableSliceRefiner.refine(
        readableRowInputs, 600, 1400, 480, 800, rowInk, autoFit = false,
        enlargeOversizedSplits = true, minimumScreenFillPercent = 50,
        requireZoomGain = true,
    )
    val rowRefineDisabled = PanelReadableSliceRefiner.refine(
        readableRowInputs, 600, 1400, 480, 800, rowInk, autoFit = false,
        enlargeOversizedSplits = false, minimumScreenFillPercent = 50,
        requireZoomGain = true,
    )
    val rowOnlyRefine = PanelReadableSliceRefiner.refineRows(
        readableRowInputs, 600, 1400, 480, 800, rowInk, autoFit = false, minimumScreenFillPercent = 50,
    )
    val crop = checkNotNull(rasters["whitespace"])
    val trimmed = PanelWhitespaceCrop.trim(PageRegion(0, 0, crop.width, crop.height)) { x, y ->
        (crop.gray[y * crop.width + x].toInt() and 255) < 247
    }

    val json = """
        {
          "hubCommit":"b5edb30235bdf7bb431b03434e708ee856158dbb",
          "panelGrid":{
            "width":${grid.width},"height":${grid.height},
            "rtl":${planJson(rtl)},
            "ltr":${planJson(ltr)},
            "rows":${planJson(rows)},
            "source480x800Overlap8":${regionsJson(sourceRegions)}
          },
          "safeTall":{
            "width":${safe.width},"height":${safe.height},
            "panel":[0,0,${safe.width},${safe.height}],
            "viewport":[480,800],"rightToLeft":true,"overlapPercent":0,
            "slices":${regionsJson(safeSlices)}
          },
          "viewportTall":${regionsJson(viewportTall)},
          "viewportWideRtl":${regionsJson(viewportWideRtl)},
          "viewportWideLtr":${regionsJson(viewportWideLtr)},
          "autoFit":${fitsJson(autoFit)},
          "contextPeek":${regionsJson(contextPeek)},
          "spreadRtl":${regionsJson(spread)},
          "webtoon":${regionsJson(webtoon)}
          ,"edgeZoom":{
            "width":${edge.width},"height":${edge.height},
            "normal":${fitsJson(edgeNormal)},"zoom":${fitsJson(edgeZoom)}
          },
          "readableRow":{
            "width":${readableRow.width},"height":${readableRow.height},
            "input":${fitsJson(readableRowInputs)},"refined":${fitsJson(rowRefine)},
            "disabled":${fitsJson(rowRefineDisabled)},"rowMode":${fitsJson(rowOnlyRefine)}
          },
          "whitespace":{
            "width":${crop.width},"height":${crop.height},"input":[0,0,${crop.width},${crop.height}],
            "trimmed":${regionsJson(listOf(trimmed))}
          }
        }
    """.trimIndent()
    File(args[1]).writeText(json + "\n")
}
