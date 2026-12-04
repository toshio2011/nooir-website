import dev.nooir.bridge.BookMetadata
import dev.nooir.bridge.GrayscaleConverter
import dev.nooir.bridge.QuantizedPage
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
)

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
                val book = if (algorithm == "LEGACY" && dither) {
                    val out = ByteArrayOutputStream()
                    XtcCodec.write(
                        if (depth == 1) XtcFormat.XTC else XtcFormat.XTCH,
                        sequenceOf(page), out, spool,
                        metadata = BookMetadata(title = title, creationUnixSeconds = 0),
                    )
                    out.toByteArray()
                } else null
                cases += GoldenCase(
                    "${if (depth == 1) "xtc" else "xtch"}-${algorithm.lowercase()}-${if (dither) "on" else "off"}",
                    depth, algorithm, dither, page, bytes, book,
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
            println("    {\"name\":\"${item.name}\",\"depth\":${item.depth},\"algorithm\":\"${item.algorithm}\",\"legacyDither\":${item.legacyDither},\"levelsHex\":\"${item.page.levels.toHex()}\",\"pageHex\":\"${item.pageBytes.toHex()}\",\"bookHex\":${item.bookBytes?.let { "\"${it.toHex()}\"" } ?: "null"}}$comma")
        }
        println("  ]")
        println("}")
    } finally {
        spool.deleteRecursively()
    }
}
