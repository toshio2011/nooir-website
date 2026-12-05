package dev.nooir.bridge

/** Minimal archive model for compiling the pinned compression adapter in isolation. */
enum class ArchiveImageType { PNG, JPEG }

data class ArchivePage(
    val chapter: String,
    val imagePng: ByteArray,
    val width: Int,
    val height: Int,
    val imageType: ArchiveImageType = ArchiveImageType.PNG,
)
