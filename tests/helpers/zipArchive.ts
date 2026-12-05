import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect } from "vitest";

export function deflatedZipPayloads(archive: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const u16 = (offset: number) => view.getUint16(offset, true);
  const u32 = (offset: number) => view.getUint32(offset, true);
  let eocd = archive.byteLength - 22;
  const minimum = Math.max(0, archive.byteLength - 65_557);
  while (eocd >= minimum && u32(eocd) !== 0x06054b50) eocd -= 1;
  if (eocd < minimum) throw new Error("ZIP end record is missing.");

  const count = u16(eocd + 10);
  let central = u32(eocd + 16);
  const entries = new Map<string, Uint8Array>();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for (let index = 0; index < count; index += 1) {
    if (u32(central) !== 0x02014b50) throw new Error("ZIP central directory is malformed.");
    const method = u16(central + 10);
    const compressedSize = u32(central + 20);
    const nameLength = u16(central + 28);
    const extraLength = u16(central + 30);
    const commentLength = u16(central + 32);
    const local = u32(central + 42);
    if (method === 8) {
      const name = decoder.decode(archive.subarray(central + 46, central + 46 + nameLength));
      if (u32(local) !== 0x04034b50) throw new Error("ZIP local header is malformed.");
      const localNameLength = u16(local + 26), localExtraLength = u16(local + 28);
      const start = local + 30 + localNameLength + localExtraLength;
      entries.set(name, archive.slice(start, start + compressedSize));
    }
    central += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

export function hubDeflateGolden(file: URL): Map<string, string> {
  const text = readFileSync(file, "utf8").trimEnd();
  return new Map(text.split("\n").map((line) => {
    const [name, digest] = line.split("\t");
    if (!name || !digest) throw new Error("Malformed Hub compressed-payload golden.");
    return [name, digest];
  }));
}

export function expectHubDeflatePayloads(archive: Uint8Array, goldenFile: URL): void {
  const actual = deflatedZipPayloads(archive);
  const expected = hubDeflateGolden(goldenFile);
  expect(Array.from(actual.keys())).toEqual(Array.from(expected.keys()));
  for (const [name, payload] of actual) {
    expect(createHash("sha256").update(payload).digest("hex"), name).toBe(expected.get(name));
  }
}
