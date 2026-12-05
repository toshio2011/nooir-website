import { zipSync, type Zippable } from "fflate";

export type ArchiveCompressionResult = {
  bytes: Uint8Array;
  name: string;
  mime: string;
  details: { compressionOnly: true; membersPreserved: true; epub: boolean; reusedOriginal: boolean };
};

/** Repack local archive members without decoding or changing their contents. */
export function repackArchive(
  sourceBytes: Uint8Array,
  files: Record<string, Uint8Array>,
  sourceName: string,
  title: string,
): ArchiveCompressionResult {
  const source = sourceName.toLowerCase();
  const epub = source.endsWith(".epub");
  if (epub) {
    if (!files.mimetype || new TextDecoder().decode(files.mimetype) !== "application/epub+zip") {
      throw new Error("The EPUB is missing its required application/epub+zip mimetype member.");
    }
    if (!files["META-INF/container.xml"]) {
      throw new Error("The EPUB is missing META-INF/container.xml and cannot be safely repacked.");
    }
  }

  const output: Zippable = {};
  if (epub) output.mimetype = [files.mimetype!, { level: 0 }];
  for (const [name, bytes] of Object.entries(files)) {
    if (epub && name === "mimetype") continue;
    output[name] = bytes;
  }

  const repacked = zipSync(output, { level: 9, mtime: new Date(2020, 0, 1) });
  // Avoid making an already-compressed archive larger. EPUB output is always
  // rebuilt so its mimetype member is first and stored without compression.
  const reusedOriginal = !epub && repacked.length >= sourceBytes.length;
  const bytes = reusedOriginal ? sourceBytes : repacked;
  const suffix = epub ? ".epub" : source.endsWith(".cbz") ? ".cbz" : ".zip";
  const mime = epub ? "application/epub+zip" : source.endsWith(".cbz") ? "application/vnd.comicbook+zip" : "application/zip";
  const base = title.replace(/\.[^.]+$/, "");
  const safe = base.replace(/[^a-zA-Z0-9_. -]/g, "_");
  return {
    bytes,
    name: `${safe}_compressed${suffix}`,
    mime,
    details: { compressionOnly: true, membersPreserved: true, epub, reusedOriginal },
  };
}
