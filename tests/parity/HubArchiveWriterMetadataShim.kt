package dev.nooir.bridge

/** Metadata model shim for compiling the pinned Hub archive writers in the Android harness. */
enum class ExportFormat { EPUB, EPUB2, CBZ }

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
