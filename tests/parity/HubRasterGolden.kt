package dev.nooir.desktop

import dev.nooir.bridge.ExportFormat
import dev.nooir.mangabridge.MangaConversionOptions
import java.awt.image.BufferedImage
import java.io.ByteArrayOutputStream
import java.io.File
import javax.imageio.ImageIO

/** Synthetic source image rendered by the pinned Hub desktop/Android-shared pipeline. */
fun main(args: Array<String>) {
    require(args.size == 1) { "Pass the website synthetic-fixture directory" }
    val output = File(args[0]).apply { mkdirs() }
    val width = 613
    val height = 1017
    val source = BufferedImage(width, height, BufferedImage.TYPE_INT_RGB)
    for (y in 0 until height) for (x in 0 until width) {
        val value = (x * 7 + y * 3 + (x / 17) * 21 + (y / 31) * 29) and 255
        source.setRGB(x, y, (value shl 16) or (value shl 8) or value)
    }
    val encoded = ByteArrayOutputStream().use { bytes ->
        check(ImageIO.write(source, "png", bytes))
        bytes.toByteArray()
    }
    source.flush()
    File(output, "hub-render-source-v1.png").writeBytes(encoded)

    val preview = NooirDesktopCli.previewImage(
        encoded,
        device = "X4",
        format = ExportFormat.XTCH,
        options = MangaConversionOptions(),
        firstChapterPage = true,
    )
    require(preview.frames.size == 1 && !preview.truncated) {
        "Expected one complete Hub preview page, got ${preview.frames.size}"
    }
    File(output, "hub-render-xtch-x4-v1.png").writeBytes(preview.frames.single())
    println("Generated source and X4/XTCH page goldens from MihonNooir b5edb30235bdf7bb431b03434e708ee856158dbb.")
}
