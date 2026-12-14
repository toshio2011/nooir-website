package dev.nooir.parity

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import dev.nooir.bridge.ArchiveImageType
import dev.nooir.bridge.ArchivePage
import dev.nooir.bridge.PngLosslessRepack
import dev.nooir.bridge.SmartArchiveCompression
import dev.nooir.bridge.BookArchiveWriter
import dev.nooir.bridge.ExtendedMetadata
import dev.nooir.bridge.ExportFormat
import dev.nooir.bridge.ReadingDirection
import dev.nooir.mangabridge.AndroidArchiveCompression
import java.io.ByteArrayOutputStream
import java.io.ByteArrayInputStream
import java.io.File
import java.security.MessageDigest
import java.util.Locale
import java.util.zip.Deflater
import java.util.zip.ZipInputStream
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.ConscryptMode
import org.robolectric.annotation.GraphicsMode

/** Synthetic Android PNG/JPEG candidate matrix from the pinned Hub SmartArchiveEncoder. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@ConscryptMode(ConscryptMode.Mode.OFF)
@Config(sdk = [35], manifest = Config.NONE)
class HubAndroidCompressionGolden {
    private val websiteRoot = File(System.getProperty("nooir.website.root", "..")).canonicalFile
    private val fixtureDir = File(websiteRoot, "tests/fixtures/hub-smart-compression-android-v1")
    private val updateGoldens = System.getProperty("nooir.updateCompressionGoldens") == "true"

    private data class Candidate(val name: String, val type: ArchiveImageType, val bytes: ByteArray, val quality: SmartArchiveCompression.Quality)

    private fun decode(bytes: ByteArray): Bitmap = requireNotNull(BitmapFactory.decodeByteArray(bytes, 0, bytes.size))

    private fun rawDeflate(bytes: ByteArray, level: Int): ByteArray {
        val deflater = Deflater(level, true)
        try {
            deflater.setInput(bytes); deflater.finish()
            val buffer = ByteArray(8192)
            val output = ByteArrayOutputStream()
            while (!deflater.finished()) {
                val count = deflater.deflate(buffer)
                check(count > 0 || deflater.finished())
                output.write(buffer, 0, count)
            }
            return output.toByteArray()
        } finally { deflater.end() }
    }

    private fun png(bitmap: Bitmap): ByteArray = ByteArrayOutputStream().also {
        check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, it))
    }.toByteArray()

    private fun jpeg(bitmap: Bitmap, quality: Int): ByteArray = ByteArrayOutputStream().also {
        check(bitmap.compress(Bitmap.CompressFormat.JPEG, quality, it))
    }.toByteArray()

    private fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    private fun metrics(source: Bitmap, candidateBytes: ByteArray, width: Int, height: Int): SmartArchiveCompression.Quality {
        val target = decode(candidateBytes)
        try {
            require(target.width == width && target.height == height)
            return SmartArchiveCompression.compare(width, height,
                { y, row -> source.getPixels(row, 0, width, 0, y, width, 1) },
                { y, row -> target.getPixels(row, 0, width, 0, y, width, 1) })
        } finally { target.recycle() }
    }

    private fun jsonNumber(value: Double): String = if (value.isInfinite()) "\"Infinity\"" else String.format(Locale.ROOT, "%.12f", value).trimEnd('0').trimEnd('.')

    private fun candidateJson(candidate: Candidate): String {
        val q = candidate.quality
        val levels = listOf(1, 6, 9).joinToString(",") { level ->
            val deflated = rawDeflate(candidate.bytes, level)
            "{\"level\":$level,\"javaRawDeflateBytes\":${deflated.size},\"javaRawDeflateSha256\":\"${sha256(deflated)}\"}"
        }
        return "{\"name\":\"${candidate.name}\",\"imageType\":\"${candidate.type}\",\"sha256\":\"${sha256(candidate.bytes)}\",\"byteLength\":${candidate.bytes.size}," +
            "\"quality\":{\"exact\":${q.exact},\"psnr\":${jsonNumber(q.psnr)},\"darkRecall\":${jsonNumber(q.darkRecall)},\"worstTileMse\":${jsonNumber(q.worstTileMse)},\"alphaMatches\":${q.alphaMatches}},\"levels\":[$levels]}"
    }

    private fun archiveSizesJson(sourceBytes: ByteArray, width: Int, height: Int): String {
        val metadata = ExtendedMetadata(
            title = "Synthetic compression parity",
            identifier = "urn:uuid:11111111-2222-3333-4444-555555555555",
            direction = ReadingDirection.RIGHT_TO_LEFT,
        )
        val source = ArchivePage("Synthetic chapter", sourceBytes, width, height)
        val cases = SmartArchiveCompression.Mode.values().flatMap { mode ->
            ExportFormat.values().filter { it == ExportFormat.CBZ || it == ExportFormat.EPUB || it == ExportFormat.EPUB2 }.map { format ->
                val encoded = AndroidArchiveCompression.encode(source, mode)
                val output = ByteArrayOutputStream()
                BookArchiveWriter.write(format, sequenceOf(encoded), output, metadata)
                val archiveBytes = output.toByteArray()
                val entries = ZipInputStream(ByteArrayInputStream(archiveBytes)).use { zip ->
                    val values = mutableListOf<String>()
                    while (true) {
                        val entry = zip.nextEntry ?: break
                        val bytes = zip.readBytes()
                        values += "{\"name\":\"${entry.name}\",\"byteLength\":${bytes.size},\"sha256\":\"${sha256(bytes)}\"}"
                        zip.closeEntry()
                    }
                    values.joinToString(",")
                }
                "{\"mode\":\"$mode\",\"format\":\"$format\",\"totalBytes\":${archiveBytes.size},\"imageType\":\"${encoded.imageType}\",\"imageSha256\":\"${sha256(encoded.imagePng)}\",\"entries\":[$entries]}"
            }
        }
        return cases.joinToString(",")
    }

    private fun multiPageArchiveSizesJson(sourceBytes: ByteArray, secondaryBytes: ByteArray, width: Int, height: Int): String {
        val metadata = ExtendedMetadata(
            title = "Synthetic compression parity",
            identifier = "urn:uuid:11111111-2222-3333-4444-555555555555",
            direction = ReadingDirection.RIGHT_TO_LEFT,
        )
        val source = ArchivePage("Synthetic chapter", sourceBytes, width, height)
        return SmartArchiveCompression.Mode.values().flatMap { mode ->
            val encoded = AndroidArchiveCompression.encode(source, mode)
            val secondary = AndroidArchiveCompression.encode(
                ArchivePage("Synthetic chapter", secondaryBytes, width, height), mode)
            val pages = sequenceOf(
                encoded.copy(chapter = "Synthetic chapter 1"),
                secondary.copy(chapter = "Synthetic chapter 2"),
            )
            ExportFormat.values().filter { it == ExportFormat.CBZ || it == ExportFormat.EPUB || it == ExportFormat.EPUB2 }.map { format ->
                val output = ByteArrayOutputStream()
                BookArchiveWriter.write(format, pages, output, metadata)
                val archiveBytes = output.toByteArray()
                val entries = ZipInputStream(ByteArrayInputStream(archiveBytes)).use { zip ->
                    val values = mutableListOf<String>()
                    while (true) {
                        val entry = zip.nextEntry ?: break
                        val bytes = zip.readBytes()
                        values += "{\"name\":\"%s\",\"byteLength\":%d,\"sha256\":\"%s\"}".format(entry.name, bytes.size, sha256(bytes))
                        zip.closeEntry()
                    }
                    values.joinToString(",")
                }
                "{\"mode\":\"%s\",\"format\":\"%s\",\"totalBytes\":%d,\"entries\":[%s]}".format(mode, format, archiveBytes.size, entries)
            }
        }.joinToString(",")
    }

    private fun persistMultiPageArchiveGolden(directoryName: String, width: Int, height: Int) {
        val directory = File(websiteRoot, "tests/fixtures/%s".format(directoryName))
        val sourceBytes = File(directory, "original.png").readBytes()
        val secondaryBytes = secondarySource(sourceBytes)
        val secondaryFile = File(directory, "original-secondary.png")
        if (updateGoldens) secondaryFile.writeBytes(secondaryBytes)
        else assertArrayEquals(secondaryFile.name, secondaryFile.readBytes(), secondaryBytes)
        val cases = multiPageArchiveSizesJson(sourceBytes, secondaryBytes, width, height)
        val json = "{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"androidApi\":35,\"width\":%d,\"height\":%d,\"cases\":[%s]}\n"
            .format(width, height, cases)
        val target = File(directory, "hub-android-multipage-archives-v1.json")
        if (updateGoldens) target.writeText(json) else assertEquals(target.readText(), json)
    }

    private fun workerRasterArchiveGolden(width: Int, height: Int, levelsFile: String): String {
        val levels = File(websiteRoot, "tests/fixtures/%s".format(levelsFile)).readBytes()
        assertEquals(width * height, levels.size)
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        try {
            val pixels = IntArray(levels.size) { index ->
                val gray = (levels[index].toInt() and 255) * 85
                (0xff shl 24) or (gray shl 16) or (gray shl 8) or gray
            }
            bitmap.setPixels(pixels, 0, width, 0, 0, width, height)
            val sourceBytes = png(bitmap)
            val source = ArchivePage("hub-render-source-v1", sourceBytes, width, height)
            val metadata = ExtendedMetadata(
                title = "Synthetic compression parity",
                direction = ReadingDirection.RIGHT_TO_LEFT,
            )
            val formats = listOf(
                ExportFormat.CBZ to "CBZ",
                ExportFormat.EPUB2 to "EPUB2",
                ExportFormat.EPUB to "EPUB3",
            )
            return SmartArchiveCompression.Mode.values().flatMap { mode ->
                val encoded = AndroidArchiveCompression.encode(source, mode)
                formats.map { (format, formatName) ->
                    val output = ByteArrayOutputStream()
                    BookArchiveWriter.write(format, sequenceOf(encoded), output, metadata)
                    val archiveBytes = output.toByteArray()
                    val entries = ZipInputStream(ByteArrayInputStream(archiveBytes)).use { zip ->
                        val values = mutableListOf<String>()
                        while (true) {
                            val entry = zip.nextEntry ?: break
                            val bytes = zip.readBytes()
                            val hashBytes = if (entry.name == "OEBPS/package.opf") {
                                String(bytes).replace(
                                    Regex("urn:uuid:[0-9a-fA-F-]{36}"),
                                    "urn:uuid:00000000-0000-0000-0000-000000000000",
                                ).toByteArray()
                            } else bytes
                            values += "{\"name\":\"%s\",\"byteLength\":%d,\"sha256\":\"%s\"}".format(entry.name, bytes.size, sha256(hashBytes))
                            zip.closeEntry()
                        }
                        values.joinToString(",")
                    }
                    val imageSha = sha256(encoded.imagePng)
                    // EPUB 3 intentionally generates a random UUID; its DEFLATE
                    // size can vary slightly, so don't make archive length a golden.
                    val totalBytes = if (format == ExportFormat.EPUB) "null" else archiveBytes.size.toString()
                    "{\"mode\":\"%s\",\"format\":\"%s\",\"imageType\":\"%s\",\"imageSha256\":\"%s\",\"totalBytes\":%s,\"entries\":[%s]}"
                        .format(mode, formatName, encoded.imageType, imageSha, totalBytes, entries)
                }
            }.joinToString(",")
        } finally { bitmap.recycle() }
    }

    private fun persistWorkerRasterCompressionGolden(device: String, width: Int, height: Int, levelsFile: String) {
        val json = "{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"androidApi\":35,\"device\":\"%s\",\"width\":%d,\"height\":%d,\"cases\":[%s]}\n"
            .format(device, width, height, workerRasterArchiveGolden(width, height, levelsFile))
        val target = File(websiteRoot, "tests/fixtures/hub-render-%s-smart-compression-v1.json".format(device))
        if (updateGoldens) target.writeText(json) else assertEquals(target.readText(), json)
    }

    @Test fun workerX4RasterCompressionMatchesAndroidBookWriter() =
        persistWorkerRasterCompressionGolden("x4", 480, 800, "hub-android-page-levels-xtch-x4-v1.bin")

    @Test fun workerX3RasterCompressionMatchesAndroidBookWriter() =
        persistWorkerRasterCompressionGolden("x3", 528, 792, "hub-android-page-levels-xtch-x3-v1.bin")

    private fun secondarySource(sourceBytes: ByteArray): ByteArray {
        val decoded = decode(sourceBytes)
        val bitmap = decoded.copy(Bitmap.Config.ARGB_8888, true)
        decoded.recycle()
        try {
            val pixels = IntArray(bitmap.width * bitmap.height)
            bitmap.getPixels(pixels, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
            for (i in pixels.indices) {
                val color = pixels[i]
                val alpha = color and -0x1000000
                val red = 255 - ((color ushr 16) and 255)
                val green = 255 - ((color ushr 8) and 255)
                val blue = 255 - (color and 255)
                pixels[i] = alpha or (red shl 16) or (green shl 8) or blue
            }
            bitmap.setPixels(pixels, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
            return png(bitmap)
        } finally { bitmap.recycle() }
    }

    private fun persistFixtureSet(directory: File, candidates: List<Candidate>, json: String) {
        if (updateGoldens) directory.mkdirs()
        for (candidate in candidates) {
            val extension = if (candidate.type == ArchiveImageType.PNG) "png" else "jpg"
            val target = File(directory, "${candidate.name}.$extension")
            if (updateGoldens) target.writeBytes(candidate.bytes)
            else assertArrayEquals(target.name, target.readBytes(), candidate.bytes)
        }
        val goldenFile = File(directory, "hub-android-candidates-v1.json")
        if (updateGoldens) goldenFile.writeText(json)
        else assertEquals(goldenFile.readText().replace(Regex(",\"fflateRawDeflateBytes\":\\d+"), ""), json)
    }

    @Test fun androidBitmapAndJpegCandidatesMatchPinnedHubEncoderPolicy() {
        val width = 257
        val height = 129
        val pixels = IntArray(width * height) { index ->
            val x = index % width
            val y = index / width
            var texture = x * 0x45d9f3b + y * 0x119de1f3 + x * y
            texture = (texture xor (texture ushr 16)) * 0x45d9f3b
            texture = texture xor (texture ushr 16)
            val noise = (texture ushr 16) % 17 - 8
            val gray = (24 + (x * 2 + y * 3) % 208 + noise).coerceIn(0, 255)
            (0xff shl 24) or (gray shl 16) or (gray shl 8) or gray
        }
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        bitmap.setPixels(pixels, 0, width, 0, 0, width, height)
        try {
            val sourceBytes = png(bitmap)
            val source = decode(sourceBytes)
            try {
                val candidates = mutableListOf(Candidate("original", ArchiveImageType.PNG, sourceBytes,
                    SmartArchiveCompression.Quality(true, Double.POSITIVE_INFINITY, 1.0, 0.0, true)))
                PngLosslessRepack.optimize(sourceBytes)?.let { bytes ->
                    candidates += Candidate("png-lossless", ArchiveImageType.PNG, bytes, metrics(source, bytes, width, height))
                }
                for (quality in listOf(95, 88, 78)) {
                    val bytes = jpeg(source, quality)
                    candidates += Candidate("jpeg-$quality", ArchiveImageType.JPEG, bytes, metrics(source, bytes, width, height))
                }

                val modes = listOf(
                    SmartArchiveCompression.Mode.ORIGINAL to "original",
                    SmartArchiveCompression.Mode.HIGH to null,
                    SmartArchiveCompression.Mode.BALANCED to null,
                    SmartArchiveCompression.Mode.SMALL to null,
                )
                val candidatesJson = candidates.joinToString(",") { candidateJson(it) }
                val choices = modes.joinToString(",") { (mode, fixed) ->
                    val actual = AndroidArchiveCompression.encode(ArchivePage("Synthetic", sourceBytes, width, height), mode)
                    val selected = candidates.firstOrNull { it.bytes.contentEquals(actual.imagePng) }
                        ?: error("Hub encoder chose an unknown candidate for $mode")
                    if (fixed != null) assertEquals(fixed, selected.name)
                    "{\"mode\":\"$mode\",\"selected\":\"${selected.name}\",\"imageType\":\"${selected.type}\",\"sha256\":\"${sha256(selected.bytes)}\"}"
                }

                val sourcePage = ArchivePage("Synthetic", sourceBytes, width, height)
                assertSame(sourcePage, AndroidArchiveCompression.encode(sourcePage, SmartArchiveCompression.Mode.ORIGINAL))
                val archiveSizes = archiveSizesJson(sourceBytes, width, height)
                val json = "{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"androidApi\":35,\"width\":$width,\"height\":$height," +
                    "\"candidates\":[$candidatesJson],\"choices\":[$choices],\"archiveSizes\":[$archiveSizes]}\n"

                persistFixtureSet(fixtureDir, candidates, json)

                assertTrue(candidates.any { it.name == "png-lossless" && it.quality.exact })
                assertTrue(candidates.all { it.bytes.isNotEmpty() })
            } finally { source.recycle() }
        } finally { bitmap.recycle() }
    }

    private fun profileSizedOpaqueArtwork(width: Int, height: Int, directoryName: String, title: String) {
        val pixels = IntArray(width * height) { index ->
            val x = index % width
            val y = index / width
            var texture = x * 0x45d9f3b + y * 0x119de1f3 + x * y
            texture = (texture xor (texture ushr 16)) * 0x45d9f3b
            texture = texture xor (texture ushr 16)
            val noise = (texture ushr 16) % 17 - 8
            val gray = (24 + (x * 2 + y * 3) % 208 + noise).coerceIn(0, 255)
            (0xff shl 24) or (gray shl 16) or (gray shl 8) or gray
        }
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        bitmap.setPixels(pixels, 0, width, 0, 0, width, height)
        try {
            val sourceBytes = png(bitmap)
            val source = decode(sourceBytes)
            try {
                val candidates = mutableListOf(Candidate("original", ArchiveImageType.PNG, sourceBytes,
                    SmartArchiveCompression.Quality(true, Double.POSITIVE_INFINITY, 1.0, 0.0, true)))
                PngLosslessRepack.optimize(sourceBytes)?.let { bytes ->
                    candidates += Candidate("png-lossless", ArchiveImageType.PNG, bytes, metrics(source, bytes, width, height))
                }
                for (quality in listOf(95, 88, 78)) {
                    val bytes = jpeg(source, quality)
                    candidates += Candidate("jpeg-$quality", ArchiveImageType.JPEG, bytes, metrics(source, bytes, width, height))
                }
                val choices = SmartArchiveCompression.Mode.values().joinToString(",") { mode ->
                    val actual = AndroidArchiveCompression.encode(ArchivePage(title, sourceBytes, width, height), mode)
                    val selected = candidates.firstOrNull { it.bytes.contentEquals(actual.imagePng) }
                        ?: error("Hub encoder chose an unknown $title candidate for $mode")
                    "{\"mode\":\"$mode\",\"selected\":\"${selected.name}\",\"imageType\":\"${selected.type}\",\"sha256\":\"${sha256(selected.bytes)}\"}"
                }
                val archiveSizes = archiveSizesJson(sourceBytes, width, height)
                val json = "{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"androidApi\":35,\"width\":$width,\"height\":$height," +
                    "\"candidates\":[${candidates.joinToString(",") { candidateJson(it) }}],\"choices\":[$choices],\"archiveSizes\":[$archiveSizes]}\n"
                persistFixtureSet(File(fixtureDir.parentFile, directoryName), candidates, json)
                assertTrue(candidates.any { it.name == "png-lossless" && it.quality.exact })
                assertTrue(candidates.all { it.bytes.isNotEmpty() })
            } finally { source.recycle() }
        } finally { bitmap.recycle() }
    }

    @Test fun x4ProfileSizedArtworkMatchesHubCandidateAndArchiveOutput() {
        profileSizedOpaqueArtwork(480, 800, "hub-smart-compression-x4-v1", "Synthetic X4 profile")
        persistMultiPageArchiveGolden("hub-smart-compression-x4-v1", 480, 800)
    }

    @Test fun x3ProfileSizedArtworkMatchesHubCandidateAndArchiveOutput() {
        profileSizedOpaqueArtwork(528, 792, "hub-smart-compression-x3-v1", "Synthetic X3 profile")
        persistMultiPageArchiveGolden("hub-smart-compression-x3-v1", 528, 792)
    }

    @Test fun alphaArtworkRejectsEveryJpegCandidate() {
        val width = 257
        val height = 129
        val pixels = IntArray(width * height) { index ->
            val x = index % width
            val y = index / width
            val alpha = if ((x / 9 + y / 7) % 3 == 0) 0 else if ((x + y) % 11 == 0) 96 else 255
            val gray = if ((x / 5 + y / 3) % 2 == 0) 0 else 255
            (alpha shl 24) or (gray shl 16) or (gray shl 8) or gray
        }
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        bitmap.setPixels(pixels, 0, width, 0, 0, width, height)
        try {
            val sourceBytes = png(bitmap)
            val source = decode(sourceBytes)
            try {
                val candidates = mutableListOf(Candidate("original", ArchiveImageType.PNG, sourceBytes,
                    SmartArchiveCompression.Quality(true, Double.POSITIVE_INFINITY, 1.0, 0.0, true)))
                PngLosslessRepack.optimize(sourceBytes)?.let { bytes ->
                    candidates += Candidate("png-lossless", ArchiveImageType.PNG, bytes, metrics(source, bytes, width, height))
                }
                for (quality in listOf(95, 88, 78)) {
                    val bytes = jpeg(source, quality)
                    val q = metrics(source, bytes, width, height)
                    assertTrue("JPEG $quality must lose alpha", !q.alphaMatches)
                    candidates += Candidate("jpeg-$quality", ArchiveImageType.JPEG, bytes, q)
                }

                val modes = SmartArchiveCompression.Mode.values().toList()
                val choices = modes.joinToString(",") { mode ->
                    val actual = AndroidArchiveCompression.encode(ArchivePage("Synthetic alpha", sourceBytes, width, height), mode)
                    val selected = candidates.firstOrNull { it.bytes.contentEquals(actual.imagePng) }
                        ?: error("Hub encoder chose an unknown alpha candidate for $mode")
                    assertEquals("JPEG cannot preserve alpha for $mode", ArchiveImageType.PNG, selected.type)
                    "{\"mode\":\"$mode\",\"selected\":\"${selected.name}\",\"imageType\":\"${selected.type}\",\"sha256\":\"${sha256(selected.bytes)}\"}"
                }
                val archiveSizes = archiveSizesJson(sourceBytes, width, height)
                val json = "{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"androidApi\":35,\"width\":$width,\"height\":$height," +
                    "\"candidates\":[${candidates.joinToString(",") { candidateJson(it) }}],\"choices\":[$choices],\"archiveSizes\":[$archiveSizes]}\n"
                persistFixtureSet(File(fixtureDir.parentFile, "hub-smart-compression-alpha-v1"), candidates, json)
            } finally { source.recycle() }
        } finally { bitmap.recycle() }
    }

    @Test fun thinLineArtworkMatchesHubDarkDetailSelection() {
        val width = 257
        val height = 129
        val pixels = IntArray(width * height) { index ->
            val x = index % width
            val y = index / width
            var texture = x * 0x45d9f3b + y * 0x119de1f3 + x * y
            texture = (texture xor (texture ushr 16)) * 0x45d9f3b
            texture = texture xor (texture ushr 16)
            val line = x % 17 == 0 || y % 13 == 0 || (x + y) % 41 == 0
            val gray = if (line) 0 else 220 + (texture ushr 16) % 20
            (0xff shl 24) or (gray shl 16) or (gray shl 8) or gray
        }
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        bitmap.setPixels(pixels, 0, width, 0, 0, width, height)
        try {
            val sourceBytes = png(bitmap)
            val source = decode(sourceBytes)
            try {
                val candidates = mutableListOf(Candidate("original", ArchiveImageType.PNG, sourceBytes,
                    SmartArchiveCompression.Quality(true, Double.POSITIVE_INFINITY, 1.0, 0.0, true)))
                PngLosslessRepack.optimize(sourceBytes)?.let { bytes ->
                    candidates += Candidate("png-lossless", ArchiveImageType.PNG, bytes, metrics(source, bytes, width, height))
                }
                for (quality in listOf(95, 88, 78)) {
                    val bytes = jpeg(source, quality)
                    candidates += Candidate("jpeg-$quality", ArchiveImageType.JPEG, bytes, metrics(source, bytes, width, height))
                }
                val choices = SmartArchiveCompression.Mode.values().joinToString(",") { mode ->
                    val actual = AndroidArchiveCompression.encode(ArchivePage("Synthetic line art", sourceBytes, width, height), mode)
                    val selected = candidates.firstOrNull { it.bytes.contentEquals(actual.imagePng) }
                        ?: error("Hub encoder chose an unknown line-art candidate for $mode")
                    "{\"mode\":\"$mode\",\"selected\":\"${selected.name}\",\"imageType\":\"${selected.type}\",\"sha256\":\"${sha256(selected.bytes)}\"}"
                }
                val archiveSizes = archiveSizesJson(sourceBytes, width, height)
                val json = "{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"androidApi\":35,\"width\":$width,\"height\":$height," +
                    "\"candidates\":[${candidates.joinToString(",") { candidateJson(it) }}],\"choices\":[$choices],\"archiveSizes\":[$archiveSizes]}\n"
                persistFixtureSet(File(fixtureDir.parentFile, "hub-smart-compression-line-art-v1"), candidates, json)
                assertTrue("line-art fixture must include dark pixels", candidates.first().quality.darkRecall == 1.0)
            } finally { source.recycle() }
        } finally { bitmap.recycle() }
    }
}
