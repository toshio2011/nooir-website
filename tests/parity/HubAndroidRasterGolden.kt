package dev.nooir.parity

import android.graphics.BitmapFactory
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.net.Uri
import dev.nooir.bridge.BookMetadata
import dev.nooir.bridge.ExportFormat
import dev.nooir.bridge.NooirDeviceProfiles
import dev.nooir.bridge.PageRegion
import dev.nooir.bridge.PanelAutoFit
import dev.nooir.bridge.PanelDetectionCore
import dev.nooir.bridge.QuantizedPage
import dev.nooir.bridge.ReadingDirection
import dev.nooir.bridge.XtcCodec
import dev.nooir.bridge.XtcFormat
import dev.nooir.mangabridge.AndroidPageSource
import dev.nooir.mangabridge.MangaConversionOptions
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest
import java.util.Collections
import java.util.zip.ZipFile
import org.junit.AfterClass
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.json.JSONObject
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.annotation.ConscryptMode
import org.robolectric.annotation.GraphicsMode

/** Executes the pinned Android adapter with Robolectric's native Android Bitmap/Canvas runtime. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@ConscryptMode(ConscryptMode.Mode.OFF)
@Config(sdk = [35], manifest = Config.NONE)
class HubAndroidRasterGolden {
    companion object {
        private val collectedArchitectureDeltas = Collections.synchronizedList(mutableListOf<JSONObject>())

        @AfterClass @JvmStatic fun writeAndAssertCollectedArchitectureDeltas() {
            if (System.getProperty("nooir.collectAndroidRasterDeltas") != "true") return
            val deltas = synchronized(collectedArchitectureDeltas) { collectedArchitectureDeltas.toList() }
            val report = JSONObject()
                .put("format", "nooir-android-raster-delta-report-v1")
                .put("architecture", System.getProperty("os.arch"))
                .put("deltas", org.json.JSONArray().apply { deltas.forEach { put(it) } })
            val output = File(System.getProperty("nooir.android.output", "target/android-reference")).canonicalFile
            output.mkdirs()
            File(output, "android-raster-delta-report-v1.json").writeText(report.toString(2) + "\n")
            assertTrue("Android exact-reference mismatches: ${deltas.joinToString { it.optString("file") }}", deltas.isEmpty())
        }
    }

    private val websiteRoot = File(System.getProperty("nooir.website.root", "..")).canonicalFile
    private val fixtures = File(websiteRoot, "tests/fixtures")
    private val output = File(System.getProperty("nooir.android.output", "target/android-reference")).canonicalFile
        .apply { mkdirs() }
    private val updateGoldens = System.getProperty("nooir.updateGoldens") == "true"

    @Test fun sourceFixtureDecodeHashesPinAndroidBitmapFactoryPixels() {
        val sources = listOf(
            "hub-render-source-v1.png",
            "hub-inner-recovery-source-v1.png",
            "hub-panel-grid-v1.png",
            "hub-panel-grid-large-v1.png",
            "hub-alpha-source-v1.png",
        )
        val rows = sources.map { name ->
            val bytes = File(fixtures, name).readBytes()
            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                ?: error("Android BitmapFactory failed to decode $name")
            try {
                val rgba = bitmapRgba(bitmap)
                """{"name":"$name","width":${bitmap.width},"height":${bitmap.height},"rgbaSha256":"${sha256(rgba)}"}"""
            } finally { bitmap.recycle() }
        }
        val json = """{"androidRuntime":"API 35 Android BitmapFactory","sources":[${rows.joinToString(",")}]}
"""
        saveOrCompare("hub-android-source-decode-goldens-v1.json", json.toByteArray())
    }

    private data class WriterParityCase(
        val id: String,
        val source: String,
        val device: String,
        val format: String,
        val width: Int,
        val height: Int,
        val options: MangaConversionOptions,
        val panelMode: String = "PANEL_BY_PANEL",
    )

    @Test fun bitmapFactoryCanvasPageAndCompleteXtchMatchCheckedAndroidBytes() {
        val sourceBytes = File(fixtures, "hub-render-source-v1.png").readBytes()
        val decoded = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory failed to decode the synthetic source")
        try {
            assertEquals(613, decoded.width)
            assertEquals(1017, decoded.height)
            val argb = IntArray(decoded.width * decoded.height)
            decoded.getPixels(argb, 0, decoded.width, 0, 0, decoded.width, decoded.height)
            val rgba = ByteArray(argb.size * 4)
            for (index in argb.indices) {
                val color = argb[index]
                val offset = index * 4
                rgba[offset] = Color.red(color).toByte()
                rgba[offset + 1] = Color.green(color).toByte()
                rgba[offset + 2] = Color.blue(color).toByte()
                rgba[offset + 3] = Color.alpha(color).toByte()
            }
            val decodedHash = sha256(rgba)
            saveOrCompare("hub-android-decoded-source-rgba.sha256", "$decodedHash\n".toByteArray())
            assertEquals(
                "Java2D diagnostic must use the same decoded source RGBA before any rendering",
                File(fixtures, "hub-desktop-decoded-source-rgba.sha256").readText().trim(),
                decodedHash,
            )
        } finally {
            decoded.recycle()
        }

        val pageSource = AndroidPageSource(RuntimeEnvironment.getApplication())
        val uri = Uri.parse("content://nooir.test/hub-render-source-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val page = pageSource.pages(listOf(uri), 480, 800, 2, MangaConversionOptions()).single()
        assertEquals(480, page.width)
        assertEquals(800, page.height)
        assertEquals(2, page.depth)
        saveOrCompare("hub-android-page-levels-xtch-x4-v1.bin", page.levels)

        val x3Page = pageSource.pages(listOf(uri), 528, 792, 2, MangaConversionOptions()).single()
        assertEquals(528, x3Page.width)
        assertEquals(792, x3Page.height)
        assertEquals(2, x3Page.depth)
        saveOrCompare("hub-android-page-levels-xtch-x3-v1.bin", x3Page.levels)

        val encodedPage = XtcCodec.encodePage(page)
        saveOrCompare("hub-android-page-bytes-xtch-x4-v1.bin", encodedPage)
        val book = writeBook(listOf(page), "hub-render-source-v1")
        saveOrCompare("hub-android-book-xtch-x4-v1.bin", book)
    }

    @Test fun invertedSourcePageHasAndroidX3AndX4LevelGoldens() {
        val sourceBytes = File(fixtures, "hub-render-source-v1.png").readBytes()
        val decoded = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory failed to decode the synthetic source")
        val invertedBytes = try {
            val pixels = IntArray(decoded.width * decoded.height)
            decoded.getPixels(pixels, 0, decoded.width, 0, 0, decoded.width, decoded.height)
            for (index in pixels.indices) {
                val color = pixels[index]
                pixels[index] = (Color.alpha(color) shl 24) or
                    ((255 - Color.red(color)) shl 16) or
                    ((255 - Color.green(color)) shl 8) or
                    (255 - Color.blue(color))
            }
            val inverted = Bitmap.createBitmap(decoded.width, decoded.height, Bitmap.Config.ARGB_8888)
            try {
                inverted.setPixels(pixels, 0, decoded.width, 0, 0, decoded.width, decoded.height)
                ByteArrayOutputStream().use { stream ->
                    check(inverted.compress(Bitmap.CompressFormat.PNG, 100, stream))
                    stream.toByteArray()
                }
            } finally { inverted.recycle() }
        } finally { decoded.recycle() }
        saveOrCompare("hub-render-source-inverted-v1.png", invertedBytes)

        val uri = Uri.parse("content://nooir.test/hub-render-source-inverted-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(invertedBytes) }
        val pageSource = AndroidPageSource(RuntimeEnvironment.getApplication())
        for ((device, width, height) in listOf(
            Triple("x3", 528, 792),
            Triple("x4", 480, 800),
        )) {
            val page = pageSource.pages(listOf(uri), width, height, 2, MangaConversionOptions()).single()
            saveOrCompare("hub-android-page-levels-xtch-${device}-inverted-v1.bin", page.levels)
        }
    }

    @Test fun lineArtSourceHasAndroidX3AndX4PageLevelGoldens() {
        val sourceBytes = File(fixtures, "hub-smart-compression-line-art-v1/original.png").readBytes()
        val uri = Uri.parse("content://nooir.test/hub-smart-compression-line-art-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val pageSource = AndroidPageSource(RuntimeEnvironment.getApplication())
        for ((device, width, height) in listOf(
            Triple("x3", 528, 792),
            Triple("x4", 480, 800),
        )) {
            val page = pageSource.pages(listOf(uri), width, height, 2, MangaConversionOptions()).single()
            saveOrCompare("hub-android-page-levels-line-art-${device}-v1.bin", page.levels)
        }
    }

    @Test fun lineArtSourceHasAndroidGoldensForEveryExplicitRenderAlgorithm() {
        val sourceBytes = File(fixtures, "hub-smart-compression-line-art-v1/original.png").readBytes()
        val uri = Uri.parse("content://nooir.test/hub-smart-compression-line-art-render-modes-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val pageSource = AndroidPageSource(RuntimeEnvironment.getApplication())
        val algorithms = listOf("FLOYD_STEINBERG", "ATKINSON", "BAYER_8X8", "THRESHOLD")
        for ((device, width, height) in listOf(
            Triple("x3", 528, 792),
            Triple("x4", 480, 800),
        )) {
            for (algorithm in algorithms) {
                val options = MangaConversionOptions(
                    renderAlgorithm = algorithm,
                    dither = algorithm != "THRESHOLD",
                )
                val page = pageSource.pages(listOf(uri), width, height, 2, options).single()
                saveOrCompare(
                    "hub-android-page-levels-line-art-${device}-${algorithm.lowercase()}-v1.bin",
                    page.levels,
                )
            }
        }
    }

    @Test fun x4LineArtSourceHasDepthOneGoldensForEveryExplicitRenderAlgorithm() {
        val sourceBytes = File(fixtures, "hub-smart-compression-line-art-v1/original.png").readBytes()
        val uri = Uri.parse("content://nooir.test/hub-smart-compression-line-art-x4-depth-one.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val pageSource = AndroidPageSource(RuntimeEnvironment.getApplication())
        val algorithms = listOf("FLOYD_STEINBERG", "ATKINSON", "BAYER_8X8", "THRESHOLD")
        for (algorithm in algorithms) {
            val options = MangaConversionOptions(
                layout = "PAGED",
                splitSpreads = false,
                renderAlgorithm = algorithm,
                dither = algorithm != "THRESHOLD",
            )
            val page = pageSource.pages(listOf(uri), 480, 800, 1, options).single()
            saveOrCompare(
                "hub-android-page-levels-line-art-x4-depth1-${algorithm.lowercase()}-v1.bin",
                page.levels,
            )
        }
    }

    @Test fun x4LineArtSourceHasAndroidEncodedPageGoldensForXtcFormats() {
        val sourceBytes = File(fixtures, "hub-smart-compression-line-art-v1/original.png").readBytes()
        val uri = Uri.parse("content://nooir.test/hub-smart-compression-line-art-x4-encoded-pages.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val algorithms = listOf("LEGACY", "FLOYD_STEINBERG", "ATKINSON", "BAYER_8X8", "THRESHOLD")
        val pageSource = AndroidPageSource(RuntimeEnvironment.getApplication())
        for (format in listOf(XtcFormat.XTC, XtcFormat.XTCH)) {
            for (algorithm in algorithms) {
                val depth = if (format == XtcFormat.XTC) 1 else 2
                val options = MangaConversionOptions(
                    layout = "PAGED",
                    splitSpreads = false,
                    renderAlgorithm = algorithm,
                    dither = algorithm != "THRESHOLD",
                )
                val page = pageSource.pages(listOf(uri), 480, 800, depth, options).single()
                saveOrCompare(
                    "hub-android-xtc-page-line-art-x4-${format.name.lowercase()}-${algorithm.lowercase()}-v1.bin",
                    XtcCodec.encodePage(page),
                )
            }
        }
    }

    @Test fun x4LineArtSourceHasAndroidPreQuantizationCanvasReference() {
        val sourceBytes = File(fixtures, "hub-smart-compression-line-art-v1/original.png").readBytes()
        val uri = Uri.parse("content://nooir.test/hub-smart-compression-line-art-x4-canvas-reference.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val options = MangaConversionOptions(layout = "PAGED", splitSpreads = false, epubColor = true)
        val page = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 480, 800, 2, options).single()
        val source = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory could not decode line-art transform trace source")
        try {
            writeAndroidTransformTrace(
                "line-art-x4-xtch", sourceBytes, 480, 800, options,
                listOf(PageRegion(0, 0, source.width, source.height)), listOf(false),
                listOf(page.colorPng ?: error("Android did not retain line-art pre-quantization frame")),
            )
        } finally { source.recycle() }
        saveOrCompare(
            "hub-android-rendered-line-art-x4-v1.png",
            page.colorPng ?: error("Android did not retain the synthetic pre-quantization render"),
        )
    }

    @Test fun additionalAndroidProfilesUseHubDimensionsAndFormatAllowLists() {
        val sourceBytes = File(fixtures, "hub-render-source-v1.png").readBytes()
        data class ProfileCase(
            val hubId: String,
            val token: String,
            val width: Int,
            val height: Int,
            val allowed: Set<ExportFormat>,
            val rejected: Set<ExportFormat>,
        )
        val cases = listOf(
            ProfileCase("X4_PRO", "x4-pro", 480, 800,
                setOf(ExportFormat.XTC, ExportFormat.XTCH, ExportFormat.EPUB, ExportFormat.EPUB2, ExportFormat.CBZ),
                emptySet()),
            ProfileCase("X4_CLASSIC", "x4-classic", 480, 800,
                setOf(ExportFormat.EPUB, ExportFormat.EPUB2),
                setOf(ExportFormat.XTC, ExportFormat.XTCH, ExportFormat.CBZ)),
            ProfileCase("BOOX_PICCO", "picco", 480, 800,
                setOf(ExportFormat.EPUB, ExportFormat.EPUB2),
                setOf(ExportFormat.XTC, ExportFormat.XTCH, ExportFormat.CBZ)),
        )
        val pageSource = AndroidPageSource(RuntimeEnvironment.getApplication())
        for (case in cases) {
            val profile = NooirDeviceProfiles.forId(case.hubId)
            assertEquals(case.width, profile.width)
            assertEquals(case.height, profile.height)
            case.allowed.forEach { format -> assertTrue("$case.hubId accepts $format", profile.accepts(format)) }
            case.rejected.forEach { format -> assertTrue("$case.hubId rejects $format", !profile.accepts(format)) }
            val uri = Uri.parse("content://nooir.test/profile-${case.token}.png")
            Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
                .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
            val page = pageSource.pages(listOf(uri), profile.width, profile.height, 2, MangaConversionOptions()).single()
            assertEquals(case.width, page.width)
            assertEquals(case.height, page.height)
            saveOrCompare("hub-android-page-levels-${case.token}-v1.bin", page.levels)
        }
    }

    @Test fun syntheticLineArtLandscapePageUsesHubOrientationAt480x800() {
        val sourceBytes = File(fixtures, "hub-smart-compression-line-art-v1/original.png").readBytes()
        val uri = Uri.parse("content://nooir.test/line-art-landscape-480x800.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val pages = AndroidPageSource(RuntimeEnvironment.getApplication()).pages(
            listOf(uri), 480, 800, 2, MangaConversionOptions(orientation = "LANDSCAPE"),
        ).toList()
        assertEquals("One wide synthetic raster remains one rotated landscape page", 1, pages.size)
        saveOrCompare("hub-android-page-levels-line-art-480x800-landscape-v1.bin", pages.single().levels)
    }

    @Test fun syntheticLineArtLandscapePageUsesHubOrientationAt528x792() {
        val sourceBytes = File(fixtures, "hub-smart-compression-line-art-v1/original.png").readBytes()
        val uri = Uri.parse("content://nooir.test/line-art-landscape-528x792.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val pages = AndroidPageSource(RuntimeEnvironment.getApplication()).pages(
            listOf(uri), 528, 792, 2, MangaConversionOptions(orientation = "LANDSCAPE"),
        ).toList()
        assertEquals("One wide synthetic raster remains one rotated landscape page", 1, pages.size)
        saveOrCompare("hub-android-page-levels-line-art-528x792-landscape-v1.bin", pages.single().levels)
    }

    @Test fun x3TexturedSourceHasAndroidApi35PreQuantizationReference() {
        val sourceBytes = File(fixtures, "hub-render-source-v1.png").readBytes()
        val decoded = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory failed to decode the X3 texture fixture")
        val region = PageRegion(0, 0, decoded.width, decoded.height)
        decoded.recycle()
        val uri = Uri.parse("content://nooir.test/x3-textured-raster-reference.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val options = MangaConversionOptions(epubColor = true)
        val page = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 528, 792, 2, options).single()
        writeAndroidTransformTrace(
            "x3-textured-xtch", sourceBytes, 528, 792, options,
            listOf(region), listOf(false),
            listOf(page.colorPng ?: error("Android did not retain the X3 pre-quantization frame")),
        )
        // This trace exists to capture an API 35 reference for diagnosis. Do not
        // require a checked-in page-level golden before it has been reviewed.
        File(output, "hub-android-page-levels-x3-v1.bin").writeBytes(page.levels)
    }

    @Test fun desktopJava2dDeltaIsIsolatedToPlatformRasterizationAfterIdenticalDecode() {
        val sourceBytes = File(fixtures, "hub-render-source-v1.png").readBytes()
        val uri = Uri.parse("content://nooir.test/hub-render-source-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val androidPage = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 480, 800, 2, MangaConversionOptions(epubColor = true)).single()
        val androidBytes = androidPage.colorPng ?: error("Expected the Android pre-grayscale render frame")
        File(output, "hub-android-rendered-rgb-xtch-x4-v1.png").writeBytes(androidBytes)
        saveOrCompare("hub-android-rendered-rgb-xtch-x4-v1.png", androidBytes)

        val desktopBytes = File(fixtures, "hub-desktop-rendered-rgb-xtch-x4-v1.png").readBytes()
        val desktop = BitmapFactory.decodeByteArray(desktopBytes, 0, desktopBytes.size)
            ?: error("Could not decode the Java2D pre-grayscale render frame")
        val android = BitmapFactory.decodeByteArray(androidBytes, 0, androidBytes.size)
            ?: error("Could not decode the Android pre-grayscale render frame")
        try {
            assertEquals(480, desktop.width)
            assertEquals(800, desktop.height)
            assertEquals(desktop.width, android.width)
            assertEquals(desktop.height, android.height)
            val expected = IntArray(desktop.width * desktop.height)
            val actual = IntArray(expected.size)
            desktop.getPixels(expected, 0, desktop.width, 0, 0, desktop.width, desktop.height)
            android.getPixels(actual, 0, android.width, 0, 0, android.width, android.height)
            var rgbDifferences = 0
            var grayscaleDifferences = 0
            var maxGrayscaleDifference = 0
            for (index in expected.indices) {
                val a = actual[index]
                val j = expected[index]
                if ((a and 0x00ffffff) != (j and 0x00ffffff)) rgbDifferences++
                fun gray(color: Int) = (((Color.red(color) * 299) + (Color.green(color) * 587) + (Color.blue(color) * 114)) / 1000)
                val delta = kotlin.math.abs(gray(a) - gray(j))
                if (delta != 0) grayscaleDifferences++
                maxGrayscaleDifference = maxOf(maxGrayscaleDifference, delta)
            }
            assertTrue("The separate Java2D and Android rasterizers should differ on this interpolation fixture", rgbDifferences > 0)
            assertTrue("The interpolation delta should be visible before grayscale quantization", grayscaleDifferences > 0)
            val diagnostic = """{"sourceRgbaSha256":"${File(fixtures, "hub-desktop-decoded-source-rgba.sha256").readText().trim()}","crop":"[0,0,613,1017]","frame":"480x800","firstDivergentStage":"platform bilinear resampling","rgbPixelDifferences":$rgbDifferences,"grayscalePixelDifferences":$grayscaleDifferences,"maxGrayscaleDifference":$maxGrayscaleDifference,"interpretation":"The conversion adapters share source pixels, source crop, frame geometry, grayscale formula and quantizer; Java2D Graphics2D bilinear sampling and Android Bitmap/Canvas filtering produce different intermediate pixels."}
"""
            File(output, "hub-raster-platform-delta-v1.json").writeText(diagnostic)
            saveOrCompare("hub-raster-platform-delta-v1.json", diagnostic.toByteArray())
            println("Java2D vs Android pre-quantization raster: $rgbDifferences RGB pixels differ; $grayscaleDifferences grayscale pixels differ; max grayscale delta $maxGrayscaleDifference.")
        } finally {
            desktop.recycle()
            android.recycle()
        }
    }

    @Test fun transparentBitmapDecodeAlphaCompositeAndDefaultDitherMatchAndroidGoldens() {
        val sourceBytes = File(fixtures, "hub-alpha-source-v1.png").readBytes()
        val decoded = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory failed to decode the transparent synthetic source")
        val width = decoded.width
        val height = decoded.height
        assertEquals(613, width)
        assertEquals(1017, height)
        val argb = IntArray(width * height)
        decoded.getPixels(argb, 0, width, 0, 0, width, height)
        val rgba = ByteArray(argb.size * 4)
        val composited = ByteArray(argb.size)
        for (index in argb.indices) {
            val color = argb[index]
            val alpha = Color.alpha(color)
            val offset = index * 4
            rgba[offset] = Color.red(color).toByte()
            rgba[offset + 1] = Color.green(color).toByte()
            rgba[offset + 2] = Color.blue(color).toByte()
            rgba[offset + 3] = alpha.toByte()
            val luminance = (Color.red(color) * 299 + Color.green(color) * 587 + Color.blue(color) * 114) / 1000
            composited[index] = ((luminance * alpha + 255 * (255 - alpha)) / 255).toByte()
        }
        saveOrCompare("hub-android-alpha-source-rgba.sha256", (sha256(rgba) + "\n").toByteArray())
        saveOrCompare("hub-android-alpha-composited-gray.sha256", (sha256(composited) + "\n").toByteArray())
        decoded.recycle()

        val uri = Uri.parse("content://nooir.test/hub-alpha-source-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val options = MangaConversionOptions(epubColor = true)
        val page = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 480, 800, 2, options).single()
        writeAndroidTransformTrace(
            "alpha-x4-xtch", sourceBytes, 480, 800, options,
            listOf(PageRegion(0, 0, width, height)), listOf(false),
            listOf(page.colorPng ?: error("Android did not retain alpha pre-quantization frame")),
        )
        saveOrCompare("hub-android-alpha-page-levels-xtch-x4-v1.bin", page.levels)
        saveOrCompare("hub-android-alpha-page-bytes-xtch-x4-v1.bin", XtcCodec.encodePage(page))
        saveOrCompare("hub-android-alpha-book-xtch-x4-v1.bin", writeBook(listOf(page), "hub-alpha-source-v1"))
    }

    @Test fun androidPanelSourcePreservesPinnedDetectionOrderThroughXtchExport() {
        val sourceBytes = File(fixtures, "hub-panel-grid-v1.png").readBytes()
        val bitmap = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory failed to decode the synthetic panel grid")
        val gray = ByteArray(bitmap.width * bitmap.height)
        val argb = IntArray(gray.size)
        bitmap.getPixels(argb, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
        for (i in argb.indices) {
            val color = argb[i]
            val alpha = Color.alpha(color)
            val luminance = (Color.red(color) * 299 + Color.green(color) * 587 + Color.blue(color) * 114) / 1000
            gray[i] = ((luminance * alpha + 255 * (255 - alpha)) / 255).toByte()
        }
        val plan = PanelDetectionCore.detect(bitmap.width, bitmap.height, gray, true, false)
        bitmap.recycle()
        val coordinates = plan.regions.map { listOf(it.left, it.top, it.right, it.bottom) }
        assertEquals(
            listOf(
                listOf(150, 0, 300, 138), listOf(0, 0, 150, 138),
                listOf(150, 138, 300, 280), listOf(0, 138, 150, 280),
                listOf(150, 280, 300, 420), listOf(0, 280, 150, 420),
            ),
            coordinates,
        )

        val options = MangaConversionOptions(
            preset = "Custom", layout = "PAGED", cropWhiteMargins = false,
            splitSpreads = false, rightToLeft = true, dither = false,
            orientation = "AUTO_FIT", overlapPercent = 0, includeCover = false,
            panelMode = "PANEL_BY_PANEL", showFullPageBeforeSplits = true,
            keepChapterFirstPageWhole = false, renderAlgorithm = "THRESHOLD",
            enlargeOversizedSplits = false,
        )
        val uri = Uri.parse("content://nooir.test/hub-panel-grid-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val pages: List<QuantizedPage> = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 480, 800, 2, options, fixedFramebuffer = true)
            .toList()
        assertTrue("Expected a full-page overview and six detected panel frames", pages.size > 1)
        assertEquals("Expected one overview and six ordered panel frames", 7, pages.size)

        val outputPages = pages.mapIndexed { index, page ->
            val pageBytes = XtcCodec.encodePage(page)
            """{"index":$index,"width":${page.width},"height":${page.height},"sha256":"${sha256(pageBytes)}"}"""
        }
        val coordinatesJson = coordinates.joinToString(prefix = "[", postfix = "]") { row -> row.joinToString(prefix = "[", postfix = "]") }
        val book = writeBook(pages, "hub-panel-grid-v1")
        saveOrCompare("hub-android-panel-book-xtch-x4-v1.bin", book)
        val golden = """{"hubCommit":"b5edb30235bdf7bb431b03434e708ee856158dbb","device":"x4","format":"XTCH","source":"hub-panel-grid-v1.png","detectionOrder":$coordinatesJson,"frames":[${outputPages.joinToString(",") }],"bookSha256":"${sha256(book)}"}
""".trimIndent().plus("\n").toByteArray()
        saveOrCompare("hub-android-panel-export-xtch-x4-v1.json", golden)
    }

    @Test fun androidInnerRowRecoveryThumbnailAndExportMatchPinnedGeometry() {
        val sourceBytes = File(fixtures, "hub-inner-recovery-source-v1.png").readBytes()
        val source = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory failed to decode the synthetic recovery source")
        assertEquals(1200, source.width)
        assertEquals(2200, source.height)
        val sourceArgb = IntArray(source.width * source.height)
        source.getPixels(sourceArgb, 0, source.width, 0, 0, source.width, source.height)
        val sourceRgba = ByteArray(sourceArgb.size * 4)
        for (i in sourceArgb.indices) {
            val color = sourceArgb[i]
            val at = i * 4
            sourceRgba[at] = Color.red(color).toByte()
            sourceRgba[at + 1] = Color.green(color).toByte()
            sourceRgba[at + 2] = Color.blue(color).toByte()
            sourceRgba[at + 3] = Color.alpha(color).toByte()
        }
        saveOrCompare("hub-android-inner-source-rgba.sha256", (sha256(sourceRgba) + "\n").toByteArray())
        val row = PageRegion(0, 0, 1200, 1443)

        val sourceScale = minOf(1.0, 600.0 / source.width, 900.0 / source.height)
        val sourceThumbWidth = (source.width * sourceScale).toInt().coerceAtLeast(1)
        val sourceThumbHeight = (source.height * sourceScale).toInt().coerceAtLeast(1)
        val sourceThumb = Bitmap.createScaledBitmap(source, sourceThumbWidth, sourceThumbHeight, true)
        val sourceGray = androidGray(sourceThumb)
        saveOrCompare("hub-android-inner-source-thumbnail-gray-v1.bin", sourceGray)
        val sourcePlan = PanelDetectionCore.detect(sourceThumbWidth, sourceThumbHeight, sourceGray, true)
        val sourceRegions = PanelDetectionCore.sourceRegions(sourcePlan, sourceThumbWidth,
            sourceThumbHeight, source.width, source.height, 0)
        assertEquals(row, sourceRegions.first())
        saveOrCompare("hub-android-inner-source-plan-v1.json", planArtifact(
            sourceThumbWidth, sourceThumbHeight, sourcePlan, sourceRegions,
        ).toByteArray())
        if (sourceThumb !== source) sourceThumb.recycle()

        val scale = minOf(1.0, 600.0 / row.width, 900.0 / row.height)
        val width = (row.width * scale).toInt().coerceAtLeast(1)
        val height = (row.height * scale).toInt().coerceAtLeast(1)
        assertEquals(600, width)
        assertEquals(721, height)
        val thumbnail = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        Canvas(thumbnail).drawBitmap(source, Rect(row.left, row.top, row.right, row.bottom),
            Rect(0, 0, width, height), Paint(Paint.FILTER_BITMAP_FLAG))
        val argb = IntArray(width * height)
        thumbnail.getPixels(argb, 0, width, 0, 0, width, height)
        val rgba = ByteArray(argb.size * 4)
        val gray = ByteArray(argb.size)
        for (i in argb.indices) {
            val c = argb[i]
            val at = i * 4
            rgba[at] = Color.red(c).toByte()
            rgba[at + 1] = Color.green(c).toByte()
            rgba[at + 2] = Color.blue(c).toByte()
            rgba[at + 3] = Color.alpha(c).toByte()
            val lum = (Color.red(c) * 299 + Color.green(c) * 587 + Color.blue(c) * 114) / 1000
            val alpha = Color.alpha(c)
            gray[i] = ((lum * alpha + 255 * (255 - alpha)) / 255).toByte()
        }
        val innerPlan = PanelDetectionCore.detect(width, height, gray, true, false)
        val innerLocalRegions = PanelDetectionCore.sourceRegions(innerPlan, width, height,
            row.width, row.height, 1)
        val innerSourceRegions = innerLocalRegions.map { it.copy(left = it.left + row.left,
            top = it.top + row.top, right = it.right + row.left, bottom = it.bottom + row.top) }
        val innerLtrPlan = PanelDetectionCore.detect(width, height, gray, false, false)
        val innerLtrLocalRegions = PanelDetectionCore.sourceRegions(innerLtrPlan, width, height,
            row.width, row.height, 1)
        val innerLtrSourceRegions = innerLtrLocalRegions.map { it.copy(left = it.left + row.left,
            top = it.top + row.top, right = it.right + row.left, bottom = it.bottom + row.top) }
        saveOrCompare("hub-android-inner-recovery-thumbnail-rgba-v1.bin", rgba)
        saveOrCompare("hub-android-inner-recovery-thumbnail-gray-v1.bin", gray)
        saveOrCompare("hub-android-inner-recovery-plan-v1.json", planArtifact(
            width, height, innerPlan, innerSourceRegions,
        ).toByteArray())
        saveOrCompare("hub-android-inner-recovery-plan-ltr-v1.json", planArtifact(
            width, height, innerLtrPlan, innerLtrSourceRegions,
        ).toByteArray())
        thumbnail.recycle()

        val uri = Uri.parse("content://nooir.test/hub-inner-recovery-source-v1.png")
        Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
            .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
        val options = MangaConversionOptions(
            preset = "Custom", layout = "PAGED", cropWhiteMargins = false,
            splitSpreads = false, rightToLeft = true, dither = false,
            orientation = "AUTO_FIT", overlapPercent = 0, includeCover = false,
            panelMode = "PANEL_BY_PANEL", showFullPageBeforeSplits = false,
            keepChapterFirstPageWhole = false, renderAlgorithm = "THRESHOLD",
            enlargeOversizedSplits = false,
        )
        val pages = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 480, 800, 2, options, fixedFramebuffer = true).toList()
        assertEquals("The recovery second look should split the tall first row into two panels", 3, pages.size)
        val renderedPages = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 480, 800, 2, options.copy(epubColor = true), fixedFramebuffer = true).toList()
        assertEquals("Color diagnostics must retain the exact XTC frame count", pages.size, renderedPages.size)
        val renderedFrames = renderedPages.mapIndexed { index, page ->
            val image = page.colorPng ?: error("AndroidPageSource omitted rendered frame $index")
            val filename = "hub-android-inner-recovery-rendered-frame-${index}-v1.png"
            saveOrCompare(filename, image)
            """{"index":$index,"name":"$filename","sha256":"${sha256(image)}"}"""
        }
        val recoveredFrames = innerSourceRegions + sourceRegions.drop(1)
        val renderedFrameOrientations = PanelAutoFit.refitFinalSlices(recoveredFrames, 480, 800).map { it.landscape }
        assertEquals("Android Auto Fit fixture orientation count", renderedPages.size, renderedFrameOrientations.size)
        val encodedPages = pages.mapIndexed { index, page ->
            val bytes = XtcCodec.encodePage(page)
            """{"index":$index,"width":${page.width},"height":${page.height},"sha256":"${sha256(bytes)}"}"""
        }
        val book = writeBook(pages, "hub-inner-recovery-source-v1")
        saveOrCompare("hub-android-inner-recovery-book-xtch-x4-v1.bin", book)
        val frameJson = recoveredFrames.joinToString(",", "[", "]") {
            "[${it.left},${it.top},${it.right},${it.bottom}]"
        }
        val orientationJson = renderedFrameOrientations.joinToString(prefix = "[", postfix = "]")
        val export = """{"hubCommit":"b5edb30235bdf7bb431b03434e708ee856158dbb","device":"x4","format":"XTCH","source":"hub-inner-recovery-source-v1.png","candidateRow":[${row.left},${row.top},${row.right},${row.bottom}],"sourceFrames":$frameJson,"renderedFrameOrientations":$orientationJson,"renderedFrames":[${renderedFrames.joinToString(",")}],"outputPages":[${encodedPages.joinToString(",")}],"bookSha256":"${sha256(book)}"}
""".trimIndent() + "\n"
        saveOrCompare("hub-android-inner-recovery-export-v1.json", export.toByteArray())
        source.recycle()
    }

    @Test fun recoveryAndPanelWriterSettingsMatrixMatchesAndroidAcrossProfilesAndFormats() {
        ensureLargePanelGridFixture()
        ensureOversizedRowFixture()
        val recovery = MangaConversionOptions(
            preset = "Custom", layout = "PAGED", cropWhiteMargins = false,
            splitSpreads = false, rightToLeft = true, dither = false,
            orientation = "AUTO_FIT", overlapPercent = 0, includeCover = false,
            panelMode = "PANEL_BY_PANEL", showFullPageBeforeSplits = false,
            keepChapterFirstPageWhole = false, renderAlgorithm = "THRESHOLD",
            enlargeOversizedSplits = false,
        )
        val cases = listOf(
            WriterParityCase("recovery-x3-xtc-ltr-overview", "hub-inner-recovery-source-v1.png",
                "x3", "XTC", 528, 792, recovery.copy(
                    rightToLeft = false, showFullPageBeforeSplits = true,
                    contextPeekPercent = 4,
                )),
            WriterParityCase("recovery-x4pro-xtch-rtl-enlarged", "hub-inner-recovery-source-v1.png",
                "x4pro", "XTCH", 480, 800, recovery.copy(
                    enlargeOversizedSplits = true, minimumScreenFillPercent = 65,
                )),
            WriterParityCase("recovery-x4-xtch-first-page-whole", "hub-inner-recovery-source-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(keepChapterFirstPageWhole = true)),
            WriterParityCase("row-inner-recovery-x4-xtch", "hub-inner-recovery-source-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    panelMode = "ROW_BY_ROW", orientation = "AUTO_FIT",
                    overlapPercent = 8, contextPeekPercent = 0,
                    showFullPageBeforeSplits = false, enlargeOversizedSplits = true,
                    dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("row-large-grid-x3-xtc-ltr", "hub-panel-grid-large-v1.png",
                "x3", "XTC", 528, 792, recovery.copy(
                    rightToLeft = false, panelMode = "ROW_BY_ROW", orientation = "AUTO_FIT",
                    overlapPercent = 8, contextPeekPercent = 0,
                    showFullPageBeforeSplits = true, enlargeOversizedSplits = true,
                    dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("row-large-grid-x3-xtc-ltr-no-enlarge", "hub-panel-grid-large-v1.png",
                "x3", "XTC", 528, 792, recovery.copy(
                    rightToLeft = false, panelMode = "ROW_BY_ROW", orientation = "AUTO_FIT",
                    overlapPercent = 8, contextPeekPercent = 0,
                    showFullPageBeforeSplits = true, enlargeOversizedSplits = false,
                    dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("panel-grid-x3-xtc-rtl-overview-peek", "hub-panel-grid-v1.png",
                "x3", "XTC", 528, 792, recovery.copy(
                    contextPeekPercent = 4, showFullPageBeforeSplits = true,
                )),
            WriterParityCase("panel-grid-x3-xtc-ltr-overview-peek", "hub-panel-grid-v1.png",
                "x3", "XTC", 528, 792, recovery.copy(
                    rightToLeft = false, contextPeekPercent = 4, showFullPageBeforeSplits = true,
                )),
            WriterParityCase("panel-grid-x4-xtch-rtl-overview-peek", "hub-panel-grid-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    contextPeekPercent = 4, showFullPageBeforeSplits = true,
                    enlargeOversizedSplits = true,
                )),
            WriterParityCase("panel-grid-x4-xtch-rtl-overview-peek-no-enlarge", "hub-panel-grid-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    contextPeekPercent = 4, showFullPageBeforeSplits = true,
                    enlargeOversizedSplits = false,
                )),
            WriterParityCase("panel-grid-x4-xtch-rtl-default-legacy", "hub-panel-grid-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    contextPeekPercent = 4, showFullPageBeforeSplits = true,
                    enlargeOversizedSplits = true, dither = true, renderAlgorithm = "LEGACY",
                )),
            WriterParityCase("row-grid-x3-xtc-ltr", "hub-panel-grid-v1.png",
                "x3", "XTC", 528, 792, recovery.copy(
                    rightToLeft = false, panelMode = "ROW_BY_ROW", orientation = "AUTO_FIT",
                    overlapPercent = 8,
                    contextPeekPercent = 0, showFullPageBeforeSplits = true,
                    enlargeOversizedSplits = true, dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("row-grid-x4-xtch-rtl-autofit", "hub-panel-grid-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    rightToLeft = true, panelMode = "ROW_BY_ROW", orientation = "AUTO_FIT",
                    overlapPercent = 8,
                    contextPeekPercent = 0, showFullPageBeforeSplits = false,
                    enlargeOversizedSplits = true, dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("row-grid-x4-xtch-rtl-autofit-no-enlarge", "hub-panel-grid-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    rightToLeft = true, panelMode = "ROW_BY_ROW", orientation = "AUTO_FIT",
                    overlapPercent = 8, contextPeekPercent = 0,
                    showFullPageBeforeSplits = false, enlargeOversizedSplits = false,
                    dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("oversized-row-x4-xtch-landscape-enlarge", "hub-android-oversized-row-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    panelMode = "ROW_BY_ROW", orientation = "LANDSCAPE", overlapPercent = 0,
                    contextPeekPercent = 0, showFullPageBeforeSplits = false,
                    enlargeOversizedSplits = true, dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("oversized-row-x4-xtch-landscape-no-enlarge", "hub-android-oversized-row-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    panelMode = "ROW_BY_ROW", orientation = "LANDSCAPE", overlapPercent = 0,
                    contextPeekPercent = 0, showFullPageBeforeSplits = false,
                    enlargeOversizedSplits = false, dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
            WriterParityCase("row-textured-x4-xtch-rtl-autofit", "hub-render-source-v1.png",
                "x4", "XTCH", 480, 800, recovery.copy(
                    rightToLeft = true, panelMode = "ROW_BY_ROW", orientation = "AUTO_FIT",
                    overlapPercent = 8, contextPeekPercent = 0,
                    showFullPageBeforeSplits = false, enlargeOversizedSplits = true,
                    dither = true, renderAlgorithm = "LEGACY",
                ), panelMode = "ROW_BY_ROW"),
        )
        val artifacts = cases.map { case ->
            val sourceBytes = File(fixtures, case.source).readBytes()
            val uri = Uri.parse("content://nooir.test/${case.id}.png")
            Shadows.shadowOf(RuntimeEnvironment.getApplication().contentResolver)
                .registerInputStreamSupplier(uri) { ByteArrayInputStream(sourceBytes) }
            val depth = if (case.format == "XTC") 1 else 2
            val captureRenderedFrame = case.id == "row-inner-recovery-x4-xtch" ||
                case.id.startsWith("oversized-row-x4-xtch-landscape-")
            val renderOptions = if (captureRenderedFrame)
                case.options.copy(epubColor = true) else case.options
            val captureGeometry = case.id == "row-inner-recovery-x4-xtch" ||
                case.id.startsWith("oversized-row-x4-xtch-landscape-")
            val diagnosticDirectory = File(output, "${case.id}-diagnostics").apply { mkdirs() }
            val pageDiagnostic = if (captureGeometry) dev.nooir.mangabridge.PanelDiagnosticArchive(diagnosticDirectory) else null
            val pages = try {
                AndroidPageSource(RuntimeEnvironment.getApplication())
                    .pages(listOf(uri), case.width, case.height, depth, renderOptions,
                        fixedFramebuffer = true, diagnostics = pageDiagnostic)
                    .toList()
            } finally { pageDiagnostic?.close() }
            if (case.id == "row-inner-recovery-x4-xtch") {
                pages.forEachIndexed { index, page ->
                    val rendered = page.colorPng ?: error("Android did not retain pre-quantization row frame $index")
                    saveOrCompare("hub-android-row-inner-recovery-x4-xtch-rendered-frame-${index}-v1.png", rendered)
                }
            }
            if (case.id.startsWith("oversized-row-x4-xtch-landscape-")) {
                pages.forEachIndexed { index, page ->
                    val rendered = page.colorPng ?: error("Android did not retain pre-quantization oversized-row frame $index")
                    saveOrCompare("hub-android-${case.id}-rendered-frame-${index}-v1.png", rendered)
                }
            }
            val encoded = pages.mapIndexed { index, page ->
                val bytes = XtcCodec.encodePage(page)
                """{"index":$index,"width":${page.width},"height":${page.height},"sha256":"${sha256(bytes)}"}"""
            }
            val book = writeBook(
                pages, case.id, if (case.format == "XTC") XtcFormat.XTC else XtcFormat.XTCH,
                if (case.options.rightToLeft) ReadingDirection.RIGHT_TO_LEFT else ReadingDirection.LEFT_TO_RIGHT,
            )
            if (case.id == "row-inner-recovery-x4-xtch") {
                saveOrCompare("hub-android-row-inner-recovery-x4-xtch-book-v1.bin", book)
            }
            if (case.id.startsWith("oversized-row-x4-xtch-landscape-")) {
                saveOrCompare("hub-android-${case.id}-book-v1.bin", book)
            }
            val canonical = book.copyOf().apply { if (size >= 300) fill(0, 296, 300) }
            val options = case.options
            var rowDetectionFallback: Boolean? = null
            var rowFrameOrientations: List<Boolean>? = null
            val sourceFrames = if (case.panelMode == "ROW_BY_ROW") {
                val decoded = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
                    ?: error("Could not decode ${case.source} for Android row-coordinate evidence")
                try {
                    val scale = minOf(1.0, 600.0 / decoded.width, 900.0 / decoded.height)
                    val thumbWidth = (decoded.width * scale).toInt().coerceAtLeast(1)
                    val thumbHeight = (decoded.height * scale).toInt().coerceAtLeast(1)
                    val thumb = Bitmap.createScaledBitmap(decoded, thumbWidth, thumbHeight, true)
                    try {
                        val argb = IntArray(thumbWidth * thumbHeight)
                        thumb.getPixels(argb, 0, thumbWidth, 0, 0, thumbWidth, thumbHeight)
                        val gray = ByteArray(argb.size) { index ->
                            val color = argb[index]
                            val luminance = (Color.red(color) * 299 + Color.green(color) * 587 + Color.blue(color) * 114) / 1000
                            val alpha = Color.alpha(color)
                            ((luminance * alpha + 255 * (255 - alpha)) / 255).toByte()
                        }
                        val plan = PanelDetectionCore.detectRows(thumbWidth, thumbHeight, gray)
                        rowDetectionFallback = plan.usedFullPageFallback
                        val rows = PanelDetectionCore.sourceRegions(plan, thumbWidth, thumbHeight, decoded.width, decoded.height,
                            PanelDetectionCore.overlapPaddingPercent(options.overlapPercent))
                        val orientations = if (options.orientation == "AUTO_FIT") PanelAutoFit.plan(
                            rows, minOf(case.width, case.height), maxOf(case.width, case.height),
                            options.rightToLeft, options.overlapPercent, preserveWholePanels = true,
                        ).map { it.landscape } else rows.map { false }
                        val frames = if (options.showFullPageBeforeSplits && rows.size > 1)
                            listOf(dev.nooir.bridge.PageRegion(0, 0, decoded.width, decoded.height)) + rows
                            else rows
                        rowFrameOrientations = if (options.showFullPageBeforeSplits && rows.size > 1) listOf(false) + orientations else orientations
                        frames
                            .joinToString(",", "[", "]") { "[${it.left},${it.top},${it.right},${it.bottom}]" }
                    } finally { if (thumb !== decoded) thumb.recycle() }
                } finally { decoded.recycle() }
            } else "[]"
            val renderedFrameJson = if (captureRenderedFrame) pages.mapIndexed { index, page ->
                val rendered = page.colorPng ?: error("Android did not retain pre-quantization row frame $index")
                val filename = "hub-android-${case.id}-rendered-frame-${index}-v1.png"
                """{"index":$index,"name":"$filename","sha256":"${sha256(rendered)}"}"""
            }.joinToString(prefix = "[", postfix = "]") else "[]"
            val renderedGeometryJson = if (captureGeometry) {
                val diagnosticFile = File(diagnosticDirectory, "panel-diagnostics.zip")
                ZipFile(diagnosticFile).use { diagnosticZip ->
                    val page = diagnosticZip.getInputStream(diagnosticZip.getEntry("pages/00001.json"))
                        .bufferedReader().use { JSONObject(it.readText()) }
                    val sourceRegions = page.getJSONArray("outputSlicesSource")
                    val rotations = page.getJSONArray("outputRotated")
                    val traceRegions = (0 until sourceRegions.length()).map { index ->
                        val region = sourceRegions.getJSONArray(index)
                        PageRegion(region.getInt(0), region.getInt(1), region.getInt(2), region.getInt(3))
                    }
                    val traceRotations = (0 until rotations.length()).map { rotations.getBoolean(it) }
                    if (captureRenderedFrame) writeAndroidTransformTrace(
                        case.id, sourceBytes, case.width, case.height, case.options, traceRegions, traceRotations,
                        pages.map { it.colorPng ?: error("Android did not retain transformed frame for ${case.id}") },
                    )
                    if (case.id.startsWith("oversized-row-x4-xtch-landscape-")) {
                        """{"sourceRegions":${page.getJSONArray("outputSlicesSource")},"rotated":${page.getJSONArray("outputRotated")}}"""
                    } else "null"
                }
            } else "null"
            val orientationsJson = rowFrameOrientations?.joinToString(prefix = "[", postfix = "]") ?: "[]"
            """{"id":"${case.id}","source":"${case.source}","device":"${case.device}","format":"${case.format}","width":${case.width},"height":${case.height},"panelMode":"${case.panelMode}","rightToLeft":${options.rightToLeft},"orientation":"${options.orientation}","overlapPercent":${options.overlapPercent},"showFullPageBeforeSplits":${options.showFullPageBeforeSplits},"contextPeekPercent":${options.contextPeekPercent},"enlargeOversizedSplits":${options.enlargeOversizedSplits},"minimumScreenFillPercent":${options.minimumScreenFillPercent},"keepChapterFirstPageWhole":${options.keepChapterFirstPageWhole},"dither":${options.dither},"renderAlgorithm":"${options.renderAlgorithm}","rowDetectionFallback":$rowDetectionFallback,"sourceFrames":$sourceFrames,"renderedFrameOrientations":$orientationsJson,"renderedFrames":$renderedFrameJson,"renderedGeometry":$renderedGeometryJson,"outputPages":[${encoded.joinToString(",")}],"normalizedBookSha256":"${sha256(canonical)}"}"""
        }
        val matrix = """{"hubCommit":"b5edb30235bdf7bb431b03434e708ee856158dbb","cases":[${artifacts.joinToString(",")}]}
""".trimIndent() + "\n"
        saveOrCompare("hub-android-writer-parity-matrix-v1.json", matrix.toByteArray())
    }

    private fun writeBook(
        pages: List<QuantizedPage>, title: String, format: XtcFormat = XtcFormat.XTCH,
        direction: ReadingDirection = ReadingDirection.RIGHT_TO_LEFT,
    ): ByteArray {
        val spool = File(output, "spool").apply { mkdirs() }
        val bytes = ByteArrayOutputStream()
        XtcCodec.write(
            format, pages.asSequence(), bytes, spool,
            metadata = BookMetadata(title = title, creationUnixSeconds = 0),
            direction = direction,
        )
        return bytes.toByteArray()
    }

    /**
     * Test-only replay of AndroidPageSource's drawBitmap path. The exported trace
     * records Android's actual Canvas matrix plus the source/destination mapping,
     * then proves the replayed RGBA bytes match the renderer's retained pre-quant
     * PNG before writing the raw intermediate pixels for browser comparison.
     */
    private fun writeAndroidTransformTrace(
        caseId: String,
        sourceBytes: ByteArray,
        width: Int,
        height: Int,
        options: MangaConversionOptions,
        regions: List<PageRegion>,
        rotatedFrames: List<Boolean>,
        preQuantPngs: List<ByteArray>,
    ) {
        require(regions.size == rotatedFrames.size && regions.size == preQuantPngs.size) {
            "Android transform trace frame metadata is incomplete for $caseId"
        }
        val source = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size)
            ?: error("Android BitmapFactory could not decode transform trace source $caseId")
        try {
            val sourceRgba = bitmapRgba(source)
            val sourceRgbaHash = sha256(sourceRgba)
            val sourceRgbaName = "android-transform-${caseId}-source-rgba-v1.bin"
            File(output, sourceRgbaName).writeBytes(sourceRgba)
            val traces = regions.mapIndexed { frameIndex, region ->
                val rotated = rotatedFrames[frameIndex]
                val needsRotation = rotated && width < height
                val viewWidth = if (needsRotation) height else width
                val viewHeight = if (needsRotation) width else height
                val regionWidth = region.right - region.left
                val regionHeight = region.bottom - region.top
                val scale = minOf(viewWidth.toFloat() / regionWidth, viewHeight.toFloat() / regionHeight)
                val drawWidth = (regionWidth * scale).toInt().coerceIn(1, viewWidth)
                val drawHeight = (regionHeight * scale).toInt().coerceIn(1, viewHeight)
                val left = (viewWidth - drawWidth) / 2
                val top = (viewHeight - drawHeight) / 2
                val sourceRect = Rect(region.left, region.top, region.right, region.bottom)
                val destinationRect = Rect(left, top, left + drawWidth, top + drawHeight)
                val rendered = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                try {
                    val canvas = Canvas(rendered)
                    canvas.drawColor(Color.WHITE)
                    if (needsRotation) {
                        canvas.save()
                        if (options.landscapeClockwise) {
                            canvas.translate(width.toFloat(), 0f)
                            canvas.rotate(90f)
                        } else {
                            canvas.translate(0f, height.toFloat())
                            canvas.rotate(-90f)
                        }
                    }
                    val canvasMatrix = Matrix(canvas.matrix)
                    val sourceToDestination = Matrix().apply {
                        setRectToRect(RectF(sourceRect), RectF(destinationRect), Matrix.ScaleToFit.FILL)
                    }
                    val composedMatrix = Matrix().apply { setConcat(canvasMatrix, sourceToDestination) }
                    val inverseMatrix = Matrix()
                    check(composedMatrix.invert(inverseMatrix)) {
                        "Android transform matrix is not invertible for $caseId frame $frameIndex"
                    }
                    val paint = Paint(Paint.FILTER_BITMAP_FLAG)
                    canvas.drawBitmap(source, sourceRect, destinationRect, paint)
                    if (needsRotation) canvas.restore()

                    val rgba = bitmapRgba(rendered)
                    val reference = BitmapFactory.decodeByteArray(
                        preQuantPngs[frameIndex], 0, preQuantPngs[frameIndex].size,
                    ) ?: error("Could not decode retained Android pre-quant frame $caseId/$frameIndex")
                    val referenceRgba = try { bitmapRgba(reference) } finally { reference.recycle() }
                    assertArrayEquals(
                        "Test-only transform replay must reproduce AndroidPageSource before quantization: $caseId frame $frameIndex",
                        referenceRgba,
                        rgba,
                    )

                    val probes = org.json.JSONArray()
                    val points = listOf(
                        0 to 0, width / 4 to height / 4, width / 2 to height / 2,
                        3 * width / 4 to height / 4, width - 1 to 0,
                        0 to height - 1, width / 4 to 3 * height / 4,
                        3 * width / 4 to 3 * height / 4, width - 1 to height - 1,
                    ).distinct()
                    for ((x, y) in points) {
                        val at = (y * width + x) * 4
                        val mappedCenter = floatArrayOf(x + 0.5f, y + 0.5f)
                        inverseMatrix.mapPoints(mappedCenter)
                        probes.put(JSONObject().put("x", x).put("y", y).put("rgba", org.json.JSONArray().apply {
                            for (channel in 0..3) put(rgba[at + channel].toInt() and 0xff)
                        }).put("mappedSourceCenter", org.json.JSONArray(mappedCenter.toList())))
                    }
                    val sourceCorners = floatArrayOf(
                        region.left.toFloat(), region.top.toFloat(),
                        region.right.toFloat(), region.top.toFloat(),
                        region.right.toFloat(), region.bottom.toFloat(),
                        region.left.toFloat(), region.bottom.toFloat(),
                    )
                    composedMatrix.mapPoints(sourceCorners)
                    val canvasValues = FloatArray(9).also(canvasMatrix::getValues)
                    val sourceToDestinationValues = FloatArray(9).also(sourceToDestination::getValues)
                    val composedValues = FloatArray(9).also(composedMatrix::getValues)
                    val rgbaName = "android-transform-${caseId}-frame-${frameIndex}-rgba-v1.bin"
                    File(output, rgbaName).writeBytes(rgba)
                    JSONObject()
                        .put("format", "nooir-android-canvas-transform-trace-v1")
                        .put("fixture", caseId)
                        .put("frameIndex", frameIndex)
                        .put("runtime", "Android API 35 Robolectric native graphics")
                        .put("architecture", System.getProperty("os.arch"))
                        .put("sourceRgbaSha256", sourceRgbaHash)
                        .put("sourceRgbaFile", sourceRgbaName)
                        .put("sourceSize", org.json.JSONArray(listOf(source.width, source.height)))
                        .put("sourceRect", org.json.JSONArray(listOf(region.left, region.top, region.right, region.bottom)))
                        .put("destinationRect", org.json.JSONArray(listOf(left, top, left + drawWidth, top + drawHeight)))
                        .put("frameSize", org.json.JSONArray(listOf(width, height)))
                        .put("virtualViewSize", org.json.JSONArray(listOf(viewWidth, viewHeight)))
                        .put("fitScale", scale.toDouble())
                        .put("drawSize", org.json.JSONArray(listOf(drawWidth, drawHeight)))
                        .put("rotated", needsRotation)
                        .put("rotationClockwise", options.landscapeClockwise)
                        .put("canvasMatrix", org.json.JSONArray(canvasValues.toList()))
                        .put("sourceToDestinationMatrix", org.json.JSONArray(sourceToDestinationValues.toList()))
                        .put("composedMatrix", org.json.JSONArray(composedValues.toList()))
                        .put("inverseMatrix", org.json.JSONArray(FloatArray(9).also(inverseMatrix::getValues).toList()))
                        .put("composedSourceCorners", org.json.JSONArray(sourceCorners.toList()))
                        .put("sampling", JSONObject()
                            .put("paintFlags", paint.flags)
                            .put("filterBitmap", paint.isFilterBitmap)
                            .put("antiAlias", paint.isAntiAlias)
                            .put("dither", paint.isDither)
                            .put("sourceConfig", source.config?.name)
                            .put("sourcePremultiplied", source.isPremultiplied))
                        .put("preQuantPngSha256", sha256(preQuantPngs[frameIndex]))
                        .put("preQuantRgbaSha256", sha256(rgba))
                        .put("replayMatchesRetainedPreQuantFrame", true)
                        .put("rgbaFile", rgbaName)
                        .put("pixelProbes", probes)
                        .toString(2).let { json ->
                            File(output, "android-transform-${caseId}-frame-${frameIndex}-trace-v1.json")
                                .writeText(json + "\n")
                        }
                } finally { rendered.recycle() }
            }
            File(output, "android-transform-${caseId}-trace-index-v1.json").writeText(
                JSONObject().put("format", "nooir-android-canvas-transform-trace-index-v1")
                    .put("fixture", caseId)
                    .put("frames", org.json.JSONArray(traces.mapIndexed { index, _ ->
                        "android-transform-${caseId}-frame-${index}-trace-v1.json"
                    }))
                    .toString(2) + "\n",
            )
        } finally { source.recycle() }
    }

    private fun androidGray(bitmap: Bitmap): ByteArray {
        val pixels = IntArray(bitmap.width * bitmap.height)
        bitmap.getPixels(pixels, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
        return ByteArray(pixels.size) { i ->
            val c = pixels[i]
            val lum = (Color.red(c) * 299 + Color.green(c) * 587 + Color.blue(c) * 114) / 1000
            val alpha = Color.alpha(c)
            ((lum * alpha + 255 * (255 - alpha)) / 255).toByte()
        }
    }

    private fun planArtifact(
        width: Int, height: Int, plan: dev.nooir.bridge.PanelPlan,
        sourceRegions: List<PageRegion>, localRegions: List<PageRegion> = plan.regions,
    ): String {
        fun regions(values: List<PageRegion>) = values.joinToString(",", "[", "]") {
            "[${it.left},${it.top},${it.right},${it.bottom}]"
        }
        val local = regions(localRegions)
        val source = regions(sourceRegions)
        return """{"width":$width,"height":$height,"fallback":${plan.usedFullPageFallback},"preserveSingleFrame":${plan.preserveSingleFrame},"reason":"${plan.reason}","regions":$local,"sourceRegions":$source}"""
    }

    private fun saveOrCompare(filename: String, actual: ByteArray) {
        File(output, filename).writeBytes(actual)
        val arm64Expected = File(File(fixtures, "hub-android-arm64-v1"), filename)
        val isArm64 = System.getProperty("os.arch").lowercase() in setOf("aarch64", "arm64")
        val expected = if (isArm64 && arm64Expected.isFile) arm64Expected else File(fixtures, filename)
        if (updateGoldens) expected.writeBytes(actual)
        else {
            val expectedBytes = expected.readBytes()
            if (System.getProperty("nooir.collectAndroidRasterDeltas") == "true") {
                if (!expectedBytes.contentEquals(actual)) synchronized(collectedArchitectureDeltas) {
                    collectedArchitectureDeltas.add(JSONObject()
                        .put("file", filename)
                        .put("expectedBytes", expectedBytes.size)
                        .put("actualBytes", actual.size)
                        .put("expectedSha256", sha256(expectedBytes))
                        .put("actualSha256", sha256(actual)))
                }
            } else assertArrayEquals("Android reference golden differs: $filename", expectedBytes, actual)
        }
    }

    private fun ensureLargePanelGridFixture() {
        val baseBytes = File(fixtures, "hub-panel-grid-v1.png").readBytes()
        val base = BitmapFactory.decodeByteArray(baseBytes, 0, baseBytes.size)
            ?: error("Could not decode the base synthetic panel-grid fixture")
        try {
            val scaled = Bitmap.createScaledBitmap(base, base.width * 4, base.height * 4, true)
            try {
                val bytes = ByteArrayOutputStream().use { stream ->
                    check(scaled.compress(Bitmap.CompressFormat.PNG, 100, stream))
                    stream.toByteArray()
                }
                val file = File(fixtures, "hub-panel-grid-large-v1.png")
                if (updateGoldens) file.writeBytes(bytes)
                else assertArrayEquals("scaled synthetic grid fixture drifted", file.readBytes(), bytes)
            } finally { scaled.recycle() }
        } finally { base.recycle() }
    }

    private fun ensureOversizedRowFixture() {
        val expected = Bitmap.createBitmap(600, 1400, Bitmap.Config.ARGB_8888)
        try {
            val pixels = IntArray(expected.width * expected.height)
            for (y in 0 until expected.height) for (x in 0 until expected.width) {
                val onArt = x in 45..554 && (y in 20..1010 || y in 1080..1380)
                val shade = if (onArt && (x * 13 + y * 31) % 97 < 45) 65 else 255
                pixels[y * expected.width + x] = Color.rgb(shade, shade, shade)
            }
            expected.setPixels(pixels, 0, expected.width, 0, 0, expected.width, expected.height)
            val bytes = ByteArrayOutputStream().use { stream ->
                check(expected.compress(Bitmap.CompressFormat.PNG, 100, stream))
                stream.toByteArray()
            }
            val file = File(fixtures, "hub-android-oversized-row-v1.png")
            if (updateGoldens) file.writeBytes(bytes)
            val decoded = BitmapFactory.decodeByteArray(file.readBytes(), 0, file.length().toInt())
                ?: error("Could not decode the synthetic oversized row source")
            try {
                assertArrayEquals("synthetic oversized row source pixels drifted", bitmapRgba(expected), bitmapRgba(decoded))
            } finally { decoded.recycle() }
        } finally { expected.recycle() }
    }

    private fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256")
        .digest(bytes).joinToString("") { "%02x".format(it) }

    private fun bitmapRgba(bitmap: Bitmap): ByteArray {
        val argb = IntArray(bitmap.width * bitmap.height)
        bitmap.getPixels(argb, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
        val rgba = ByteArray(argb.size * 4)
        for (index in argb.indices) {
            val color = argb[index]
            val offset = index * 4
            rgba[offset] = Color.red(color).toByte()
            rgba[offset + 1] = Color.green(color).toByte()
            rgba[offset + 2] = Color.blue(color).toByte()
            rgba[offset + 3] = Color.alpha(color).toByte()
        }
        return rgba
    }
}
