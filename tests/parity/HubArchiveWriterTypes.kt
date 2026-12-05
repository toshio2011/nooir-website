package dev.nooir.bridge

import java.security.MessageDigest

/** Minimal compile-time model shim for the pinned upstream archive writers. */
enum class ExportFormat { EPUB, EPUB2, CBZ }

enum class ReadingDirection { LEFT_TO_RIGHT, RIGHT_TO_LEFT, TOP_TO_BOTTOM }

data class ExtendedMetadata(
    val title: String,
    val author: String = "",
    val artist: String = "",
    val description: String = "",
    val genres: List<String> = emptyList(),
    val publisher: String = "",
    val language: String = "en",
    val series: String = title,
    val identifier: String = "",
    val sourceUrl: String = "",
    val status: String = "",
    val rights: String = "",
    val direction: ReadingDirection = ReadingDirection.RIGHT_TO_LEFT,
)

/** SHA-256 inventory of raw DEFLATE member bytes from a generated ZIP32 archive. */
fun hubDeflatePayloadDigests(archive: ByteArray): String {
    fun u16(offset: Int) = (archive[offset].toInt() and 255) or ((archive[offset + 1].toInt() and 255) shl 8)
    fun u32(offset: Int) = u16(offset).toLong() or (u16(offset + 2).toLong() shl 16)
    fun sha256(bytes: ByteArray) = MessageDigest.getInstance("SHA-256")
        .digest(bytes).joinToString("") { "%02x".format(it) }

    val eocd = (archive.size - 22 downTo (archive.size - 65_557).coerceAtLeast(0))
        .firstOrNull { u32(it) == 0x06054b50L } ?: error("ZIP end record is missing")
    val count = u16(eocd + 10)
    var central = u32(eocd + 16).toInt()
    val entries = mutableListOf<String>()
    repeat(count) {
        check(u32(central) == 0x02014b50L) { "ZIP central directory is malformed" }
        val method = u16(central + 10)
        val compressedSize = u32(central + 20).toInt()
        val nameLength = u16(central + 28)
        val extraLength = u16(central + 30)
        val commentLength = u16(central + 32)
        val localOffset = u32(central + 42).toInt()
        if (method == 8) {
            val name = String(archive, central + 46, nameLength, Charsets.UTF_8)
            check(u32(localOffset) == 0x04034b50L) { "ZIP local header is malformed" }
            val localNameLength = u16(localOffset + 26)
            val localExtraLength = u16(localOffset + 28)
            val payloadStart = localOffset + 30 + localNameLength + localExtraLength
            val compressed = archive.copyOfRange(payloadStart, payloadStart + compressedSize)
            entries += "$name\t${sha256(compressed)}"
        }
        central += 46 + nameLength + extraLength + commentLength
    }
    return if (entries.isEmpty()) "" else entries.joinToString("\n", postfix = "\n")
}
