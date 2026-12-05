package dev.nooir.parity

import dev.nooir.bridge.ArchiveImageType
import dev.nooir.bridge.ArchivePage
import dev.nooir.bridge.BookArchiveWriter
import dev.nooir.bridge.ExtendedMetadata
import dev.nooir.bridge.ExportFormat
import dev.nooir.bridge.hubDeflatePayloadDigests
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest
import java.util.zip.ZipInputStream

private fun sha256(bytes: ByteArray) = MessageDigest.getInstance("SHA-256")
    .digest(bytes).joinToString("") { "%02x".format(it) }

fun main() {
    val root = File(System.getProperty("nooir.website.root", ".")).canonicalFile
    val fixtures = File(root, "tests/fixtures")
    val input = File(fixtures, "hub-smart-compression-android-v1")
    val pageBytes = listOf("original.png", "jpeg-95.jpg", "png-lossless.png").map { File(input, it).readBytes() }
    val metadata = ExtendedMetadata(
        title = "A & B <Test>", author = "Writer \"Two\"", artist = "Artist 'A'",
        description = "A description <&>", genres = listOf("Action", "Fantasy & Sci-Fi"),
        publisher = "Publisher", language = "ja", series = "Manga Title", identifier = "id-123",
        sourceUrl = "https://example.org/?a=1&b=2", status = "Reading", rights = "© 2026",
    )
    val inputs = sequenceOf(
        ArchivePage("Chapter & One", pageBytes[0]!!, 257, 129, isCover = true),
        ArchivePage("Chapter & One", pageBytes[1]!!, 257, 129, imageType = ArchiveImageType.JPEG),
        ArchivePage("Chapter <Two>", pageBytes[2]!!, 257, 129),
    ).toList()
    val cases = listOf(
        Triple("epub3-single", ExportFormat.EPUB, 1) to metadata,
        Triple("epub3-by-chapter", ExportFormat.EPUB, 0) to metadata,
        Triple("epub2-single", ExportFormat.EPUB2, 1) to metadata,
        Triple("epub2-by-chapter", ExportFormat.EPUB2, 0) to metadata,
        Triple("epub2-default-id-single", ExportFormat.EPUB2, 1) to metadata.copy(identifier = ""),
    )
    var total = 0
    for ((case, meta) in cases) {
        val (name, format, pagesPerXhtml) = case
        val output = ByteArrayOutputStream()
        check(BookArchiveWriter.write(format, inputs.asSequence(), output, meta, pagesPerXhtml) == inputs.size)
        val archiveBytes = output.toByteArray()
        System.getProperty("nooir.dumpEpubArchives")?.takeIf { it.isNotBlank() }?.let { directory ->
            File(directory).mkdirs()
            File(directory, "$name.epub").writeBytes(archiveBytes)
        }
        val entries = mutableListOf<Pair<String, ByteArray>>()
        ZipInputStream(ByteArrayInputStream(archiveBytes)).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: break
                entries += entry.name to zip.readBytes()
            }
        }
        val directory = File(fixtures, "hub-epub-writer-v1/$name")
        val order = entries.joinToString("\n", postfix = "\n") { it.first }
        val digests = entries.joinToString("\n", postfix = "\n") { (path, bytes) -> "$path\t${bytes.size}\t${sha256(bytes)}" }
        val archiveSize = "${output.size()}\n"
        val deflateDigests = hubDeflatePayloadDigests(archiveBytes)
        if (System.getProperty("nooir.updateEpubGoldens") == "true") {
            directory.mkdirs()
            File(directory, "entry-order.txt").writeText(order)
            File(directory, "entry-digests.tsv").writeText(digests)
            File(directory, "archive-size.txt").writeText(archiveSize)
            File(directory, "entry-deflate-sha256.tsv").writeText(deflateDigests)
        } else {
            check(File(directory, "entry-order.txt").readText() == order) { "$name Hub EPUB entry order differs" }
            check(File(directory, "entry-digests.tsv").readText() == digests) { "$name Hub EPUB member bytes differ" }
            check(File(directory, "archive-size.txt").readText() == archiveSize) { "$name Hub EPUB archive size differs" }
            check(File(directory, "entry-deflate-sha256.tsv").readText() == deflateDigests) { "$name Hub compressed bytes differ" }
        }
        println("$name: ${output.size()} archive bytes")
        total += output.size()
    }
    println("PASS pinned Hub EPUB 2/3 writers: ${cases.size} packages, $total total bytes")
}
