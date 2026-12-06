import dev.nooir.bridge.BookMetadata
import dev.nooir.bridge.BookChapter
import dev.nooir.bridge.GrayscaleConverter
import dev.nooir.bridge.QuantizedPage
import dev.nooir.bridge.XtcBookPreview
import dev.nooir.bridge.XtcCodec
import dev.nooir.bridge.XtcFormat
import java.io.ByteArrayOutputStream
import java.io.File

private data class GoldenCase(
    val name: String,
    val depth: Int,
    val algorithm: String,
    val legacyDither: Boolean,
    val page: QuantizedPage,
    val pageBytes: ByteArray,
    val bookBytes: ByteArray?,
    val metadataBookBytes: ByteArray?,
    val unicodeMetadataBookBytes: ByteArray?,
    val readerInspection: ReaderInspection?,
)
private data class ReaderPage(val width: Int, val height: Int, val levels: ByteArray)
private data class ReaderInspection(val format: String, val pageCount: Int, val pages: List<ReaderPage>) {
    fun toJson(): String {
        val encodedPages = pages.joinToString(",") { page ->
            """{"width":${page.width},"height":${page.height},"levelsHex":"${page.levels.toHex()}"}"""
        }
        return """{"format":"$format","pageCount":$pageCount,"pages":[$encodedPages]}"""
    }
}

private fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it.toInt() and 0xff) }

/** Generates checked-in vectors directly from the pinned MihonNooir source files. */
fun main() {
    val width = 8
    val height = 8
    val luminance = ByteArray(width * height) { ((it * 73 + 19) and 0xff).toByte() }
    val title = "Hub parity fixture"
    val spool = File.createTempFile("nooir-hub-parity-", ".tmp").also { it.delete(); it.mkdirs() }
    val cases = mutableListOf<GoldenCase>()
    try {
        for (depth in listOf(1, 2)) {
            val variants = listOf(
                "LEGACY" to true,
                "LEGACY" to false,
                "FLOYD_STEINBERG" to true,
                "ATKINSON" to true,
                "BAYER_8X8" to true,
                "THRESHOLD" to true,
            )
            for ((algorithm, dither) in variants) {
                val page = GrayscaleConverter.quantize(width, height, luminance, depth, algorithm, dither)
                val bytes = XtcCodec.encodePage(page)
                val secondLevels = ByteArray(page.levels.size) { index ->
                    val level = page.levels[index].toInt() and 255
                    (if (depth == 1) 1 - level else 3 - level).toByte()
                }
                val secondPage = QuantizedPage(width, height, secondLevels, depth)
                val book = if (algorithm == "LEGACY" && dither) {
                    val out = ByteArrayOutputStream()
                    XtcCodec.write(
                        if (depth == 1) XtcFormat.XTC else XtcFormat.XTCH,
                        sequenceOf(page, secondPage), out, spool,
                        metadata = BookMetadata(title = title, creationUnixSeconds = 0),
                    )
                    out.toByteArray()
                } else null
                val metadataBook = if (algorithm == "LEGACY" && dither) {
                    val out = ByteArrayOutputStream()
                    XtcCodec.write(
                        if (depth == 1) XtcFormat.XTC else XtcFormat.XTCH,
                        sequenceOf(page, secondPage), out, spool,
                        metadata = BookMetadata(title = title, author = "Fixture Author", publisher = "Fixture Press", language = "fi", creationUnixSeconds = 0, coverPage = 0),
                        chapters = listOf(BookChapter("Section 1", 0, 1)),
                        direction = dev.nooir.bridge.ReadingDirection.LEFT_TO_RIGHT,
                    )
                    out.toByteArray()
                } else null
                val unicodeMetadataBook = if (algorithm == "LEGACY" && dither) {
                    val out = ByteArrayOutputStream()
                    XtcCodec.write(
                        if (depth == 1) XtcFormat.XTC else XtcFormat.XTCH,
                        sequenceOf(page, secondPage), out, spool,
                        metadata = BookMetadata(
                            title = "本の題名 " + "語".repeat(50),
                            author = "芬蘭 読書家".repeat(12), publisher = "出版社".repeat(12),
                            language = "fi_日本語", creationUnixSeconds = 0, coverPage = 0,
                        ),
                        chapters = listOf(BookChapter("第1章 " + "余白".repeat(30), 0, 1)),
                        direction = dev.nooir.bridge.ReadingDirection.LEFT_TO_RIGHT,
                    )
                    out.toByteArray()
                } else null
                val reader = book?.let { bytes ->
                    val file = File.createTempFile("nooir-hub-reader-", ".xtc")
                    try {
                        file.writeBytes(bytes)
                        val preview = XtcBookPreview(file)
                        val decodedPages = (0 until preview.pageCount).map { index ->
                            val decoded = preview.page(index)
                            ReaderPage(decoded.width, decoded.height, decoded.levels)
                        }
                        ReaderInspection(preview.format.name, preview.pageCount, decodedPages)
                    } finally {
                        file.delete()
                    }
                }
                cases += GoldenCase(
                    "${if (depth == 1) "xtc" else "xtch"}-${algorithm.lowercase()}-${if (dither) "on" else "off"}",
                    depth, algorithm, dither, page, bytes, book, metadataBook, unicodeMetadataBook,
                    reader,
                )
            }
        }

        println("{")
        println("  \"hubCommit\": \"b5edb30235bdf7bb431b03434e708ee856158dbb\",")
        println("  \"width\": $width,")
        println("  \"height\": $height,")
        println("  \"title\": \"$title\",")
        println("  \"luminanceHex\": \"${luminance.toHex()}\",")
        println("  \"cases\": [")
        cases.forEachIndexed { index, item ->
            val comma = if (index == cases.lastIndex) "" else ","
            val reader = item.readerInspection?.toJson() ?: "null"
            println("    {\"name\":\"${item.name}\",\"depth\":${item.depth},\"algorithm\":\"${item.algorithm}\",\"legacyDither\":${item.legacyDither},\"levelsHex\":\"${item.page.levels.toHex()}\",\"pageHex\":\"${item.pageBytes.toHex()}\",\"bookHex\":${item.bookBytes?.let { "\"${it.toHex()}\"" } ?: "null"},\"metadataBookHex\":${item.metadataBookBytes?.let { "\"${it.toHex()}\"" } ?: "null"},\"unicodeMetadataBookHex\":${item.unicodeMetadataBookBytes?.let { "\"${it.toHex()}\"" } ?: "null"},\"readerInspection\":$reader}$comma")
        }
        println("  ]")
        println("}")
    } finally {
        spool.deleteRecursively()
    }
}
