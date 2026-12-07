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
private val edgeMetadata = ReflowMetadata("L'Été & 日本 <Reader>", "", "Converted locally from PDF, without OCR", "en")
private val edgeSections = listOf(
    "PDF page 7" to "<!-- source PDF page 7 -->\n<p>Été &lt;livre&gt; &amp; caractères. This first paragraph clears the Hub text threshold.</p>",
    "PDF page 8" to "<!-- source PDF page 8 -->\n<p>Deuxième page with enough text to verify section ordering in the archive.</p>",
)

fun main() {
    val cases = ReflowEpubFormat.entries.flatMap { format -> listOf(
        Triple("baseline", ReflowMetadata(title, author, "Converted locally from PDF, without OCR"), listOf(sectionTitle to body)),
        Triple("unicode-sections", edgeMetadata, edgeSections),
    ).map { (scenario, metadata, sections) ->
        val file = File.createTempFile("nooir-reflow-parity-", ".epub")
        try {
            ReflowEpubWriter.write(file, metadata, format) { writer ->
                sections.forEach { (heading, content) -> writer.addSection(heading, content) }
            }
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
            "{\"format\":\"${format.name}\",\"scenario\":\"$scenario\",\"members\":[${members.joinToString(",")}] }"
        } finally { file.delete() }
    } }
    println("{\"hubCommit\":\"$hubCommit\",\"cases\":[${cases.joinToString(",")}]}")
}
