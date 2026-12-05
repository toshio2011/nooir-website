# Third-party notices

## Mihon-Nooir smart compression primitives

The experimental browser-side smart compression selector is a TypeScript port informed by Mihon-Nooir's `SmartArchiveCompression.kt`, and the isolated PNG repacker is a port of `PngLosslessRepack.kt`, both at commit `b5edb30235bdf7bb431b03434e708ee856158dbb`. The pinned Hub `SmartArchiveEncoder.kt` and Android `AndroidArchiveCompression.kt` are also compiled directly by the synthetic codec test harness. The source files are under `overlay/app/src/main/java/dev/nooir/bridge/` and `overlay/app/src/main/java/dev/nooir/mangabridge/`. The Android encoder and image codecs have not been ported or enabled in the website. Kotlin golden generators compile the pinned upstream sources directly.

The experimental CBZ container writer in `src/tools/cbzWriter.ts` is a TypeScript port of the CBZ path in `BookArchiveWriter.kt` from the same commit. `scripts/test-hub-cbz-writer-parity.sh` compiles the pinned Hub writer directly with a test-only shim for shared metadata model types; its synthetic golden verifies member order and member content. The Hub writer source remains the authoritative implementation.

The EPUB 3 writer in `src/tools/epubWriter.ts` ports the EPUB path in `BookArchiveWriter.kt`; its EPUB 2 path ports `Epub2Writer.kt`, and `src/tools/hubUuid.ts` reproduces Java `UUID.nameUUIDFromBytes` for Hub's default EPUB 2 identifier. `scripts/test-hub-epub-writer-parity.sh` compiles both pinned Hub writers directly with test-only model shims. Five synthetic goldens verify archive member order and every uncompressed member byte. Mihon-Nooir remains the authoritative implementation.

Copyright (c) 2026 Mihon-Nooir integration contributors

MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
