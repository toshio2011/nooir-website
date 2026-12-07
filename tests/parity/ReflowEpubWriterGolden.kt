import dev.nooir.bridge.ReflowEpubFormat
import dev.nooir.bridge.ReflowEpubWriter
import dev.nooir.bridge.ReflowMetadata
import java.io.File
import java.util.Base64
import java.util.zip.ZipFile

private val hubCommit = "b5edb30235bdf7bb431b03434e708ee856158dbb"
private val title = "Fixture & Book"
private val author = "Nooir"
private val sectionTitle = "PDF pages 1–2"
private val body = "<!-- source PDF page 1 -->\n" +
    "<p>First &lt;paragraph&gt; &amp; safe. This synthetic paragraph clears the pinned Hub threshold.</p>\n" +
    "<!-- source PDF page 2 -->\n" +
    "<p>Second paragraph. This synthetic paragraph also clears the pinned Hub threshold.</p>"

fun main() {
    val cases = ReflowEpubFormat.entries.map { format ->
        val file = File.createTempFile("nooir-reflow-parity-", ".epub")
        try {
            ReflowEpubWriter.write(file,
                ReflowMetadata(title, author, "Converted locally from PDF, without OCR"), format,
            ) { it.addSection(sectionTitle, body) }
            val members = ZipFile(file).use { zip ->
                val entries = zip.entries()
                buildList {
                    while (entries.hasMoreElements()) {
                        val entry = entries.nextElement()
                        val raw = zip.getInputStream(entry).use { it.readBytes().toString(Charsets.UTF_8) }
                        val normalized = raw
                            .replace(Regex("urn:uuid:[0-9a-fA-F-]{36}"), "urn:uuid:<UUID>")
                            .replace(Regex("<meta property=\"dcterms:modified\">[^<]+</meta>"), "<meta property=\"dcterms:modified\"><MODIFIED></meta>")
                        val encoded = Base64.getEncoder().encodeToString(normalized.toByteArray(Charsets.UTF_8))
                        add("[\"${entry.name}\",\"$encoded\"]")
                    }
                }
            }
            "{\"format\":\"${format.name}\",\"members\":[${members.joinToString(",")}] }"
        } finally { file.delete() }
    }
    println("{\"hubCommit\":\"$hubCommit\",\"cases\":[${cases.joinToString(",")}]}")
}
