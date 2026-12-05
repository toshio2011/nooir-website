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
    val png = File(input, "original.png").readBytes()
    val jpg = File(input, "jpeg-95.jpg").readBytes()
    val metadata = ExtendedMetadata(
        title = "A & B <Test>", author = "Writer \"Two\"", artist = "Artist 'A'",
        description = "A description <&>", genres = listOf("Action", "Fantasy & Sci-Fi"),
        publisher = "Publisher", language = "ja", series = "Manga Title", identifier = "id-123",
        sourceUrl = "https://example.org/?a=1&b=2", status = "Reading", rights = "© 2026",
    )
    val output = ByteArrayOutputStream()
    val pages = sequenceOf(
        ArchivePage("Chapter & One", png, 257, 129, isCover = true),
        ArchivePage("Chapter <Two>", jpg, 257, 129, imageType = ArchiveImageType.JPEG),
    )
    check(BookArchiveWriter.write(ExportFormat.CBZ, pages, output, metadata) == 2)
    val archiveBytes = output.toByteArray()
    System.getProperty("nooir.dumpCbzArchive")?.takeIf { it.isNotBlank() }?.let { path ->
        File(path).parentFile?.mkdirs()
        File(path).writeBytes(archiveBytes)
    }
    val entries = mutableListOf<Pair<String, ByteArray>>()
    ZipInputStream(ByteArrayInputStream(archiveBytes)).use { zip ->
        while (true) {
            val entry = zip.nextEntry ?: break
            entries += entry.name to zip.readBytes()
        }
    }

    val directory = File(fixtures, "hub-cbz-writer-v1")
    val expectedOrder = entries.joinToString("\n", postfix = "\n") { it.first }
    val expectedDigests = entries.joinToString("\n", postfix = "\n") { (name, bytes) ->
        "$name\t${bytes.size}\t${sha256(bytes)}"
    }
    val comicInfo = entries.first { it.first == "ComicInfo.xml" }.second
    val nooirMetadata = entries.first { it.first == "nooir-metadata.json" }.second
    val archiveSize = "${output.size()}\n"
    val deflateDigests = hubDeflatePayloadDigests(archiveBytes)
    if (System.getProperty("nooir.updateCbzGoldens") == "true") {
        directory.mkdirs()
        File(directory, "entry-order.txt").writeText(expectedOrder)
        File(directory, "entry-digests.tsv").writeText(expectedDigests)
        File(directory, "ComicInfo.xml").writeBytes(comicInfo)
        File(directory, "nooir-metadata.json").writeBytes(nooirMetadata)
        File(directory, "archive-size.txt").writeText(archiveSize)
        File(directory, "entry-deflate-sha256.tsv").writeText(deflateDigests)
    } else {
        check(File(directory, "entry-order.txt").readText() == expectedOrder) { "Hub CBZ entry order differs" }
        check(File(directory, "entry-digests.tsv").readText() == expectedDigests) { "Hub CBZ member bytes differ" }
        check(File(directory, "ComicInfo.xml").readBytes().contentEquals(comicInfo)) { "Hub ComicInfo golden differs" }
        check(File(directory, "nooir-metadata.json").readBytes().contentEquals(nooirMetadata)) { "Hub metadata golden differs" }
        check(File(directory, "archive-size.txt").readText() == archiveSize) { "Hub CBZ archive size differs" }
        check(File(directory, "entry-deflate-sha256.tsv").readText() == deflateDigests) { "Hub CBZ compressed bytes differ" }
    }
    println("PASS pinned Hub CBZ writer: ${entries.size} members, ${output.size()} total bytes")
}
