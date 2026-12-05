package dev.nooir.bridge

import java.security.MessageDigest
import java.util.Locale

/** Synthetic selector fixture for the pinned Android/Hub policy, not a codec claim. */
fun main() {
    val width = 257
    val height = 129
    val source = IntArray(width * height) { index ->
        val x = index % width
        val y = index / width
        val lum = if (x < 128) 35 + y % 7 else 224 - y % 9
        val alpha = if ((x + y) % 37 == 0) 128 else 255
        (alpha shl 24) or (lum shl 16) or ((lum + 2).coerceAtMost(255) shl 8) or (lum - 2).coerceAtLeast(0)
    }
    fun altered(kind: String): IntArray = source.copyOf().also { pixels ->
        for (index in pixels.indices) {
            val p = pixels[index]
            val x = index % width
            val y = index / width
            pixels[index] = when (kind) {
                "tiny" -> if (index % 113 == 0) p xor 0x00000100 else p
                "dark-loss" -> if (x < 128) (p and -0x1000000) or 0x00808080 else p
                "alpha" -> if (index % 89 == 0) p xor 0x01000000 else p
                "right-tile" -> if (x >= 128 && y < 128) (p and -0x1000000) or 0x003f3f3f else p
                else -> p
            }
        }
    }
    fun rows(pixels: IntArray): (Int, IntArray) -> Unit = { y, out ->
        System.arraycopy(pixels, y * width, out, 0, width)
    }
    fun quality(name: String, target: IntArray): String {
        val q = SmartArchiveCompression.compare(width, height, rows(source), rows(target))
        val psnr = if (q.psnr.isInfinite()) "\"Infinity\"" else String.format(Locale.ROOT, "%.12f", q.psnr)
        return "{\"name\":\"$name\",\"exact\":${q.exact},\"psnr\":$psnr," +
            "\"darkRecall\":${String.format(Locale.ROOT, "%.12f", q.darkRecall)}," +
            "\"worstTileMse\":${String.format(Locale.ROOT, "%.12f", q.worstTileMse)},\"alphaMatches\":${q.alphaMatches}}"
    }

    val sourceBytes = ByteArray(128) { ((it * 73 + 19) % 251).toByte() }
    val losslessBytes = ByteArray(16) { 0x41 }
    val lossyBytes = ByteArray(24) { 0x42 }
    val tinyBytes = ByteArray(32) { 0x43 }
    val noisyLosslessBytes = ByteArray(128) { ((it * 37 + 15) % 251).toByte() }
    fun javaRawDeflate(bytes: ByteArray, level: Int): ByteArray {
        val deflater = java.util.zip.Deflater(level, true)
        try {
            deflater.setInput(bytes); deflater.finish()
            val buffer = ByteArray(8192)
            val output = java.io.ByteArrayOutputStream()
            while (!deflater.finished()) {
                val count = deflater.deflate(buffer)
                check(count > 0 || deflater.finished())
                output.write(buffer, 0, count)
            }
            return output.toByteArray()
        } finally { deflater.end() }
    }
    fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256")
        .digest(bytes).joinToString("") { "%02x".format(it) }
    val original = SmartArchiveCompression.Candidate("original", sourceBytes, width, height,
        SmartArchiveCompression.Quality(true, Double.POSITIVE_INFINITY, 1.0, 0.0, true))
    val lossyQuality = SmartArchiveCompression.Quality(false, 42.0, .999, 100.0, true)
    val lossless = SmartArchiveCompression.Candidate("lossless", losslessBytes, width, height,
        SmartArchiveCompression.Quality(true, Double.POSITIVE_INFINITY, 1.0, 0.0, true))
    val noisyLossless = SmartArchiveCompression.Candidate("noisy-lossless", noisyLosslessBytes, width, height,
        SmartArchiveCompression.Quality(true, Double.POSITIVE_INFINITY, 1.0, 0.0, true))
    val lossy = SmartArchiveCompression.Candidate("lossy", lossyBytes, width, height, lossyQuality)
    val smaller = SmartArchiveCompression.Candidate("smaller", tinyBytes, width, height,
        SmartArchiveCompression.Quality(false, 42.0, .999, 100.0, true))
    fun select(name: String, mode: SmartArchiveCompression.Mode, candidates: List<SmartArchiveCompression.Candidate<String>>): String {
        val selected = SmartArchiveCompression.choose(original, candidates.asSequence(), mode)
        return "{\"name\":\"$name\",\"mode\":\"$mode\",\"selected\":\"${selected.value}\"}"
    }
    val modes = SmartArchiveCompression.Mode.values()
    val choices = mutableListOf<String>()
    for (mode in modes) {
        choices += select("mode-$mode", mode, listOf(lossy))
    }
    val tooSoft = lossy.copy(quality = lossyQuality.copy(psnr = 41.999))
    val weakDark = lossy.copy(quality = lossyQuality.copy(darkRecall = .9949))
    val badTile = lossy.copy(quality = lossyQuality.copy(worstTileMse = 400.001))
    val alphaLoss = lossy.copy(quality = lossyQuality.copy(alphaMatches = false))
    choices += select("high-just-below", SmartArchiveCompression.Mode.HIGH, listOf(tooSoft))
    choices += select("balanced-dark-below", SmartArchiveCompression.Mode.BALANCED, listOf(weakDark))
    choices += select("small-tile-above", SmartArchiveCompression.Mode.SMALL, listOf(badTile))
    choices += select("alpha-loss", SmartArchiveCompression.Mode.SMALL, listOf(alphaLoss))
    choices += select("lossless-within-three-percent", SmartArchiveCompression.Mode.SMALL, listOf(lossy, lossless))
    choices += select("smaller-lossy", SmartArchiveCompression.Mode.SMALL, listOf(noisyLossless, smaller))
    choices += select("wrong-dimensions", SmartArchiveCompression.Mode.SMALL, listOf(lossy.copy(width = width - 1)))

    val payloads = listOf("source" to sourceBytes, "lossless" to losslessBytes, "lossy" to lossyBytes,
        "smaller" to tinyBytes, "noisy-lossless" to noisyLosslessBytes)
        .joinToString(",") { (name, bytes) ->
            val levels = listOf(1, 6, 9).joinToString(",") { level ->
                val compressed = javaRawDeflate(bytes, level)
                "{\"level\":$level,\"javaRawDeflateBytes\":${compressed.size},\"javaRawDeflateSha256\":\"${sha256(compressed)}\"}"
            }
            "{\"name\":\"$name\",\"byteLength\":${bytes.size},\"rawDeflateBytes\":${SmartArchiveCompression.zipPayloadSize(bytes)},\"levels\":[$levels]}"
        }
    println("{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"cases\":[" +
        listOf("exact" to source, "tiny" to altered("tiny"), "dark-loss" to altered("dark-loss"),
            "alpha" to altered("alpha"), "right-tile" to altered("right-tile"))
            .joinToString(",") { (name, pixels) -> quality(name, pixels) } +
        "],\"payloads\":[" + payloads + "],\"choices\":[" + choices.joinToString(",") + "]}")
}
