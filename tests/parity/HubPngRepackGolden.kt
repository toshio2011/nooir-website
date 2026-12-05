package dev.nooir.bridge

import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest
import java.util.zip.CRC32
import java.util.zip.DeflaterOutputStream
import java.util.zip.Inflater

private val pngSignature = byteArrayOf(137.toByte(), 80, 78, 71, 13, 10, 26, 10)

private fun chunk(type: String, data: ByteArray): ByteArray {
    val typeBytes = type.toByteArray(Charsets.US_ASCII)
    val crc = CRC32().apply { update(typeBytes); update(data) }.value.toInt()
    val output = ByteArrayOutputStream()
    fun int(value: Int) { for (shift in listOf(24, 16, 8, 0)) output.write(value ushr shift) }
    int(data.size); output.write(typeBytes); output.write(data); int(crc)
    return output.toByteArray()
}

private data class PngChunk(val type: String, val bytes: ByteArray, val data: ByteArray)

private fun parse(png: ByteArray): List<PngChunk> {
    require(png.copyOfRange(0, 8).contentEquals(pngSignature))
    val result = mutableListOf<PngChunk>()
    var position = 8
    while (position < png.size) {
        val length = java.nio.ByteBuffer.wrap(png, position, 4).int
        require(length >= 0 && position + length + 12 <= png.size)
        val type = String(png, position + 4, 4, Charsets.US_ASCII)
        val data = png.copyOfRange(position + 8, position + 8 + length)
        result += PngChunk(type, png.copyOfRange(position, position + length + 12), data)
        position += length + 12
    }
    return result
}

private fun makeFixture(): ByteArray {
    val width = 23
    val height = 17
    val header = ByteArray(13)
    java.nio.ByteBuffer.wrap(header).putInt(width).putInt(height).put(8).put(6).put(0).put(0).put(0)
    val scanlines = ByteArrayOutputStream()
    repeat(height) { y ->
        scanlines.write(0) // PNG filter None
        repeat(width) { x ->
            scanlines.write((x * 17 + y * 3) and 255)
            scanlines.write((x * 5 + y * 29) and 255)
            scanlines.write((x * 31 + y * 7) and 255)
            scanlines.write(if ((x + y) % 7 == 0) 128 else 255)
        }
    }
    val compressed = ByteArrayOutputStream().also { output ->
        DeflaterOutputStream(output).use { it.write(scanlines.toByteArray()) }
    }.toByteArray()
    val result = ByteArrayOutputStream().also { output ->
        output.write(pngSignature)
        output.write(chunk("IHDR", header))
        output.write(chunk("tEXt", "Software\u0000Nooir synthetic fixture".toByteArray(Charsets.ISO_8859_1)))
        val first = compressed.size / 3
        val second = compressed.size * 2 / 3
        output.write(chunk("IDAT", compressed.copyOfRange(0, first)))
        output.write(chunk("IDAT", compressed.copyOfRange(first, second)))
        output.write(chunk("IDAT", compressed.copyOfRange(second, compressed.size)))
        output.write(chunk("IEND", byteArrayOf()))
    }.toByteArray()
    return result
}

private fun assembled(chunks: List<Pair<String, ByteArray>>): ByteArray = ByteArrayOutputStream().also { output ->
    output.write(pngSignature)
    chunks.forEach { (type, data) -> output.write(chunk(type, data)) }
}.toByteArray()

private fun rejectedMutations(source: ByteArray): Map<String, ByteArray> {
    val chunks = parse(source)
    val parts = chunks.filter { it.type == "IDAT" }.map { it.data }
    val zlib = parts.fold(ByteArrayOutputStream()) { out, part -> out.apply { write(part) } }.toByteArray()
    val textCrcLast = 8 + chunks[0].bytes.size + chunks[1].bytes.size - 1
    val badCrc = source.clone().also { it[textCrcLast] = (it[textCrcLast].toInt() xor 1).toByte() }
    val badZlib = zlib.clone().also { it[it.size / 2] = (it[it.size / 2].toInt() xor 0x40).toByte() }
    val boundaryScanlines = ByteArray(1581).also { scanlines ->
        repeat(17) { row ->
            val start = row * 93
            scanlines[start] = 0
            for (index in 1 until 93) scanlines[start + index] = ((start + index) * 112 + 2175).toByte()
        }
    }
    val boundaryZlib = ByteArrayOutputStream().also { output ->
        DeflaterOutputStream(output).use { it.write(boundaryScanlines) }
    }.toByteArray()
    val beforeData = chunks.takeWhile { it.type != "IDAT" }.map { it.type to it.data }
    val afterData = chunks.dropWhile { it.type != "IDAT" }.dropWhile { it.type == "IDAT" }.map { it.type to it.data }
    val nonContiguous = listOf(
        "IHDR" to chunks.first { it.type == "IHDR" }.data,
        "tEXt" to chunks.first { it.type == "tEXt" }.data,
        "IDAT" to parts[0],
        "tEXt" to "gap\u0000not-contiguous".toByteArray(Charsets.ISO_8859_1),
        "IDAT" to parts[1], "IDAT" to parts[2], "IEND" to byteArrayOf(),
    )
    return linkedMapOf(
        "signature" to source.clone().also { it[0] = 0 },
        "chunk-crc" to badCrc,
        "bad-zlib" to assembled(beforeData + listOf("IDAT" to badZlib) + afterData),
        "trailing-zlib" to assembled(beforeData + listOf("IDAT" to (zlib + byteArrayOf(0x7e))) + afterData),
        "trailing-zlib-byte-aligned" to assembled(beforeData + listOf("IDAT" to (boundaryZlib + byteArrayOf(0x7e))) + afterData),
        "non-contiguous-idat" to assembled(nonContiguous),
        "apng" to assembled(chunks.take(1).map { it.type to it.data } + listOf("acTL" to byteArrayOf(0, 0, 0, 1, 0, 0, 0, 1)) + chunks.drop(1).map { it.type to it.data }),
        "missing-iend" to source.copyOf(source.size - 12),
    )
}

private fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

private fun inflateIdat(chunks: List<PngChunk>): ByteArray {
    val stream = ByteArrayOutputStream()
    val inflater = Inflater()
    val compressed = chunks.filter { it.type == "IDAT" }.fold(ByteArrayOutputStream()) { out, chunk -> out.apply { write(chunk.data) } }.toByteArray()
    try {
        inflater.setInput(compressed)
        val buffer = ByteArray(8192)
        while (!inflater.finished()) {
            val count = inflater.inflate(buffer)
            require(count > 0 || inflater.finished()) { "PNG inflate made no progress" }
            stream.write(buffer, 0, count)
        }
        require(inflater.remaining == 0)
    } finally { inflater.end() }
    return stream.toByteArray()
}

fun main(args: Array<String>) {
    val fixture = File(args.single())
    val source = makeFixture()
    fixture.writeBytes(source)
    val output = PngLosslessRepack.optimize(source) ?: error("Hub did not repack synthetic source")
    val outputChunks = parse(output)
    val copiedChunks = outputChunks.filter { it.type != "IDAT" }.fold(ByteArrayOutputStream()) { out, chunk -> out.apply { write(chunk.bytes) } }.toByteArray()
    val mutations = rejectedMutations(source)
    val rejected = mutations.map { (name, bytes) ->
        check(PngLosslessRepack.optimize(bytes) == null) { "Hub accepted invalid synthetic case $name" }
        "\"$name\":true"
    }
    println("{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"sourceSha256\":\"${sha256(source)}\",\"optimized\":true,\"changed\":${!source.contentEquals(output)},\"outputChunks\":[${outputChunks.joinToString(",") { "\"${it.type}\"" }}],\"idatChunks\":${outputChunks.count { it.type == "IDAT" }},\"scanlineSha256\":\"${sha256(inflateIdat(outputChunks))}\",\"copiedNonIdatSha256\":\"${sha256(copiedChunks)}\",\"rejects\":{${rejected.joinToString(",")}}}")
}
