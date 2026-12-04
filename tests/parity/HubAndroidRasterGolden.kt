package dev.nooir.parity

import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import dev.nooir.bridge.BookMetadata
import dev.nooir.bridge.PanelDetectionCore
import dev.nooir.bridge.QuantizedPage
import dev.nooir.bridge.XtcCodec
import dev.nooir.bridge.XtcFormat
import dev.nooir.mangabridge.AndroidPageSource
import dev.nooir.mangabridge.MangaConversionOptions
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Executes the pinned Android adapter with Robolectric's native Android Bitmap/Canvas runtime. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], manifest = Config.NONE)
class HubAndroidRasterGolden {
    private val websiteRoot = File(System.getProperty("nooir.website.root", "..")).canonicalFile
    private val fixtures = File(websiteRoot, "tests/fixtures")
    private val output = File(System.getProperty("nooir.android.output", "target/android-reference")).canonicalFile
        .apply { mkdirs() }
    private val updateGoldens = System.getProperty("nooir.updateGoldens") == "true"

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

        val encodedPage = XtcCodec.encodePage(page)
        saveOrCompare("hub-android-page-bytes-xtch-x4-v1.bin", encodedPage)
        val book = writeBook(listOf(page), "hub-render-source-v1")
        saveOrCompare("hub-android-book-xtch-x4-v1.bin", book)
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
        val page = AndroidPageSource(RuntimeEnvironment.getApplication())
            .pages(listOf(uri), 480, 800, 2, MangaConversionOptions()).single()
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

    private fun writeBook(pages: List<QuantizedPage>, title: String): ByteArray {
        val spool = File(output, "spool").apply { mkdirs() }
        val bytes = ByteArrayOutputStream()
        XtcCodec.write(
            XtcFormat.XTCH, pages.asSequence(), bytes, spool,
            metadata = BookMetadata(title = title, creationUnixSeconds = 0),
        )
        return bytes.toByteArray()
    }

    private fun saveOrCompare(filename: String, actual: ByteArray) {
        File(output, filename).writeBytes(actual)
        val expected = File(fixtures, filename)
        if (updateGoldens) expected.writeBytes(actual)
        else assertArrayEquals("Android reference golden differs: $filename", expected.readBytes(), actual)
    }

    private fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256")
        .digest(bytes).joinToString("") { "%02x".format(it) }
}
