import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { writeHubZip } from "./hubZipWriter";
import { deflatedZipPayloads } from "../../tests/helpers/zipArchive";

describe("Hub ZIP framing", () => {
  it("writes stored and UTF-8 DEFLATE entries with Hub's descriptor behavior", () => {
    const stored = new TextEncoder().encode("123456789");
    const deflated = new TextEncoder().encode("reader data ".repeat(50));
    const archive = writeHubZip([
      { name: "mimetype", bytes: stored, method: "STORE" },
      { name: "notes/café.txt", bytes: deflated },
    ]);
    const entries = unzipSync(archive);
    expect(entries.mimetype).toEqual(stored);
    expect(entries["notes/café.txt"]).toEqual(deflated);
    const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
    expect(view.getUint32(14, true)).toBe(0xcbf43926);
    expect(view.getUint16(6, true) & 0x0008).toBe(0);
    const nextHeader = 30 + new TextEncoder().encode("mimetype").length + stored.length;
    expect(view.getUint32(nextHeader, true)).toBe(0x04034b50);
    expect(view.getUint16(nextHeader + 6, true) & 0x0808).toBe(0x0808);
    const deflatedPayloads = deflatedZipPayloads(archive);
    const rawDeflatedPayload = deflatedPayloads.get("notes/café.txt");
    expect(rawDeflatedPayload).toBeTruthy();
    const descriptor = nextHeader + 30 + new TextEncoder().encode("notes/café.txt").length + rawDeflatedPayload!.length;
    expect(view.getUint32(descriptor, true)).toBe(0x08074b50);
  });

  it("rejects unsupported levels, empty archives and duplicate member names", () => {
    expect(() => writeHubZip([], 6)).toThrow(/At least one/);
    expect(() => writeHubZip([{ name: "page", bytes: new Uint8Array([1]) }], 10)).toThrow(/level/);
    expect(() => writeHubZip([
      { name: "page", bytes: new Uint8Array([1]) },
      { name: "page", bytes: new Uint8Array([2]) },
    ])).toThrow(/Duplicate ZIP member/);
  });
});
