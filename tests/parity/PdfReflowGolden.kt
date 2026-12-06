import dev.nooir.bridge.PdfReflowLines

private data class Case(val name: String, val lines: List<PdfReflowLines.Line>, val bands: List<PdfReflowLines.FigureBand>)

fun main() {
    val cases = listOf(
        Case("fragments-and-paragraph-gap", listOf(
            PdfReflowLines.Line("A positioned", 0f, 100f, 12f),
            PdfReflowLines.Line("line.", 70f, 100f, 12f),
            PdfReflowLines.Line("Next line", 0f, 118f, 12f),
            PdfReflowLines.Line("continued", 0f, 136f, 12f),
            PdfReflowLines.Line("New paragraph", 0f, 190f, 12f),
            PdfReflowLines.Line("last line", 0f, 208f, 12f),
            PdfReflowLines.Line("42", 495f, 950f, 10f),
        ), emptyList()),
        Case("drop-cap-and-soft-hyphen", listOf(
            PdfReflowLines.Line("T", 50f, 150f, 30f),
            PdfReflowLines.Line("he open-", 70f, 140f, 12f),
            PdfReflowLines.Line("ing sentence.", 0f, 158f, 12f),
            PdfReflowLines.Line("A second line", 0f, 176f, 12f),
        ), emptyList()),
        Case("figure-band-separation", listOf(
            PdfReflowLines.Line("Before figure", 20f, 100f, 12f),
            PdfReflowLines.Line("After figure", 20f, 150f, 12f),
            PdfReflowLines.Line("continuation", 20f, 168f, 12f),
        ), listOf(PdfReflowLines.FigureBand(110f, 140f))),
        Case("empty-and-printed-page-number", listOf(
            PdfReflowLines.Line("Only the printed page number", 0f, 970f, 12f),
            PdfReflowLines.Line("12", 490f, 900f, 10f),
        ), emptyList()),
    )
    println("{\"hubCommit\":\"b5edb30235bdf7bb431b03434e708ee856158dbb\",\"cases\":[")
    cases.forEachIndexed { index, item ->
        val paragraphs = PdfReflowLines.paragraphs(item.lines, 1000f, 1000f, item.bands)
        val lineJson = item.lines.joinToString(",") { "{\"text\":\"${it.text}\",\"x\":${it.x},\"y\":${it.y},\"fontSize\":${it.fontSize}}" }
        val bandJson = item.bands.joinToString(",") { "{\"top\":${it.top},\"bottom\":${it.bottom}}" }
        val paragraphJson = paragraphs.joinToString(",") { "{\"y\":${it.y},\"text\":\"${it.text}\"}" }
        val comma = if (index == cases.lastIndex) "" else ","
        println("{\"name\":\"${item.name}\",\"pageWidth\":1000,\"pageHeight\":1000,\"lines\":[$lineJson],\"figureBands\":[$bandJson],\"paragraphs\":[$paragraphJson]}$comma")
    }
    println("]}")
}
